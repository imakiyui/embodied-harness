"""Expose one RoboTwin task through the Embodied Harness JSON-RPC bridge."""

from __future__ import annotations

import argparse
import base64
from io import BytesIO
import importlib
import math
import os
from pathlib import Path
import sys
import time
from typing import Any

from PIL import Image
import yaml


def _load_yaml(path: Path) -> dict[str, Any]:
    with path.open("r", encoding="utf-8") as stream:
        value = yaml.safe_load(stream)
    if not isinstance(value, dict):
        raise ValueError(f"expected a mapping in {path}")
    return value


GRASP_FIELDS = ("pre_grasp_m", "lift_m", "success_lift_m", "gripper_pos")


def _mapping(value: object, field: str) -> dict[str, Any]:
    if not isinstance(value, dict):
        raise ValueError(f"sidecar config {field} must be a mapping")
    return value


def _finite_float(value: object, field: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"sidecar config {field} must be a finite number")
    number = float(value)
    if not math.isfinite(number):
        raise ValueError(f"sidecar config {field} must be a finite number")
    return number


def load_sidecar_config(path: Path) -> dict[str, Any]:
    """Load the required sensor, object, and grasp mappings."""
    raw = _load_yaml(path)
    sensors = {str(key): str(name) for key, name in _mapping(raw.get("sensors"), "sensors").items()}
    objects: dict[str, dict[str, int]] = {}
    for object_name, points in _mapping(raw.get("objects"), "objects").items():
        point_map = _mapping(points, f"objects.{object_name}")
        objects[str(object_name)] = {str(arm): int(index) for arm, index in point_map.items()}
    grasp_raw = _mapping(raw.get("grasp"), "grasp")
    grasp = {field: _finite_float(grasp_raw.get(field), f"grasp.{field}") for field in GRASP_FIELDS}
    if "prepare_gripper_pos" in grasp_raw:
        grasp["prepare_gripper_pos"] = _finite_float(
            grasp_raw["prepare_gripper_pos"], "grasp.prepare_gripper_pos"
        )
    return {"sensors": sensors, "objects": objects, "grasp": grasp}


def _prepare_task_config(root: Path, scene: str, task_config: str, seed: int) -> dict[str, Any]:
    from envs import CONFIGS_PATH

    config = _load_yaml(root / "task_config" / f"{task_config}.yml")
    embodiment_catalog = _load_yaml(Path(CONFIGS_PATH) / "_embodiment_config.yml")
    camera_catalog = _load_yaml(Path(CONFIGS_PATH) / "_camera_config.yml")
    embodiment = config["embodiment"]
    if not isinstance(embodiment, list) or len(embodiment) != 1:
        raise ValueError("the RoboTwin sidecar requires one dual-arm embodiment")
    robot_file = embodiment_catalog[embodiment[0]]["file_path"]
    embodiment_config = _load_yaml(Path(robot_file) / "config.yml")
    head_camera = camera_catalog[config["camera"]["head_camera_type"]]
    config.update({
        "task_name": scene,
        "left_robot_file": robot_file,
        "right_robot_file": robot_file,
        "left_embodiment_config": embodiment_config,
        "right_embodiment_config": embodiment_config,
        "dual_arm_embodied": True,
        "head_camera_h": head_camera["h"],
        "head_camera_w": head_camera["w"],
        "render_freq": 0,
        "save_data": False,
        "eval_mode": True,
        "seed": seed,
        "now_ep_num": 0,
    })
    return config


class RoboTwinRuntime:
    """Own one initialized RoboTwin environment and translate semantic operations."""

    def __init__(self, root: Path, scene: str, task_config: str, seed: int, sidecar: dict[str, Any]) -> None:
        self.scene = scene
        self.sensors = sidecar["sensors"]
        self.objects = sidecar["objects"]
        self.grasp = sidecar["grasp"]
        module = importlib.import_module(f"envs.{scene}")
        task_type = getattr(module, scene)
        self.env = task_type()
        self.env.setup_demo(**_prepare_task_config(root, scene, task_config, seed))

    def close(self) -> None:
        self.env.close_env(clear_cache=True)

    def camera_grab(self, sensor_id: str) -> dict[str, Any]:
        camera_name = self.sensors.get(sensor_id)
        if camera_name is None:
            raise ValueError(f"unknown sensor: {sensor_id}")
        observation = self.env.get_obs()["observation"]
        if camera_name == "observer_camera":
            rgb = self.env.cameras.get_observer_rgb()
        else:
            camera = observation.get(camera_name)
            if not isinstance(camera, dict) or "rgb" not in camera:
                raise ValueError(f"sensor is not enabled: {sensor_id}")
            rgb = camera["rgb"]
        image = Image.fromarray(rgb)
        encoded = BytesIO()
        image.save(encoded, format="PNG")
        return {
            "pngBase64": base64.b64encode(encoded.getvalue()).decode("ascii"),
            "width": image.width,
            "height": image.height,
            "sensorId": sensor_id,
            "t": int(time.time() * 1000),
        }

    def object_locate(self, object_name: str) -> dict[str, Any]:
        actor = self._actor(object_name)
        if actor is None:
            return {"object": object_name, "unknown": True}
        pose = actor.get_pose()
        return {
            "object": object_name,
            "x": float(pose.p[0]),
            "y": float(pose.p[1]),
            "z": float(pose.p[2]),
            "qw": float(pose.q[0]),
            "qx": float(pose.q[1]),
            "qy": float(pose.q[2]),
            "qz": float(pose.q[3]),
        }

    def robot_proprio(self) -> dict[str, Any]:
        joints = self.env.get_obs()["joint_action"].get("vector")
        if joints is None:
            raise ValueError("task configuration does not enable qpos")
        return {"joints": [float(value) for value in joints], "t": int(time.time() * 1000)}

    def robot_grasp(self, target: str) -> dict[str, str]:
        from envs.utils import ArmTag

        actor = self._actor(target)
        if actor is None:
            return {"outcome": "failed"}
        before_z = float(actor.get_pose().p[2])
        arm = ArmTag("right" if actor.get_pose().p[0] > 0 else "left")
        prepare_gripper_pos = self.grasp.get("prepare_gripper_pos")
        if prepare_gripper_pos is not None:
            self.env.move(self.env.close_gripper(arm, pos=prepare_gripper_pos))
        points = self.objects.get(target)
        contact_point_id = None if points is None else points.get("left" if arm == "left" else "right")
        self.env.move(self.env.grasp_actor(
            actor,
            arm,
            pre_grasp_dis=self.grasp["pre_grasp_m"],
            contact_point_id=contact_point_id,
            gripper_pos=self.grasp["gripper_pos"],
        ))
        self.env.move(self.env.move_by_displacement(arm, z=self.grasp["lift_m"], move_axis="arm"))
        after_z = float(actor.get_pose().p[2])
        outcome = "succeeded" if self.env.plan_success and after_z - before_z >= self.grasp["success_lift_m"] else "failed"
        return {"outcome": outcome}

    def _actor(self, object_name: str) -> Any | None:
        actor = getattr(self.env, object_name, None)
        return actor if hasattr(actor, "get_pose") else None


def handle_rpc_request(runtime: RoboTwinRuntime, payload: object) -> dict[str, Any]:
    """Return the JSON-RPC response for one decoded request payload."""
    request_id = payload.get("id") if isinstance(payload, dict) else None
    try:
        if not isinstance(payload, dict) or payload.get("jsonrpc") != "2.0":
            raise ValueError("invalid JSON-RPC request")
        method = payload.get("method")
        params = payload.get("params", {})
        if not isinstance(params, dict) or params.get("scene") != runtime.scene:
            raise ValueError("requested scene is not loaded")
        if method == "system.health":
            result = {"scene": runtime.scene}
        elif method == "camera.grab":
            result = runtime.camera_grab(str(params.get("sensorId", "")))
        elif method == "object.locate":
            result = runtime.object_locate(str(params.get("object", "")))
        elif method == "robot.proprio":
            result = runtime.robot_proprio()
        elif method == "robot.grasp":
            result = runtime.robot_grasp(str(params.get("target", "")))
        else:
            raise ValueError(f"unknown method: {method}")
        return {"jsonrpc": "2.0", "id": request_id, "result": result}
    except Exception as error:
        return {
            "jsonrpc": "2.0",
            "id": request_id,
            "error": {"code": -32000, "message": str(error)},
        }


def create_app(runtime: RoboTwinRuntime) -> Any:
    """Create the single-scene JSON-RPC application."""
    from flask import Flask, jsonify, request

    app = Flask(__name__)

    @app.post("/")
    def rpc() -> Any:
        payload = request.get_json(force=True)
        return jsonify(handle_rpc_request(runtime, payload))

    return app


def main() -> None:
    """Initialize RoboTwin before accepting bridge requests."""
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, required=True)
    parser.add_argument("--scene", required=True)
    parser.add_argument("--task-config", required=True)
    parser.add_argument("--seed", type=int, required=True)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--sidecar-config", type=Path, required=True)
    args = parser.parse_args()
    root = args.root.resolve()
    sidecar_config = args.sidecar_config.resolve()
    os.chdir(root)
    sys.path.insert(0, str(root))
    runtime = RoboTwinRuntime(
        root,
        args.scene,
        args.task_config,
        args.seed,
        load_sidecar_config(sidecar_config),
    )
    try:
        create_app(runtime).run(host=args.host, port=args.port, threaded=False, use_reloader=False)
    finally:
        runtime.close()


if __name__ == "__main__":
    main()
