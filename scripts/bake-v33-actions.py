#!/usr/bin/env python3
"""Append the approved V33 samples and optional V34 worship to the deployed #229 assets."""
import argparse
import hashlib
import io
import json
import math
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image


SAMPLES = {
    "idle": "2c2b299f7efef2ad5d9fc30b862a27088017ebbb4bb4cd48da2c68234970558e",
    "incense": "f507fcdccaa75f95309d492318e192aff2085e2d6e5e493b6d3d06d0e30b2255",
    "bell": "b965758b0049d48a59b6d1408d444cc58dcdd6dcb7549122650a01c90e45e139",
    "lamp": "0c261b417cfd3614591b2d9056ac0de60d03afac362ca90debedb5216866c5a5",
    "rise": "bda047bf19503effec774be379c47da23bd6df6539fd2f6e1ed1a4ee4e0069cb",
    "worshipV34": "26c263e5afe752d89a9620448906562888d052c74f5870defc4ddd70c6a3bce9",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ("handoff_tools", "glb", "samples", "base_models", "output"):
        parser.add_argument(name, type=Path)
    parser.add_argument("--worship-v34", type=Path, help="48-frame worship sampler output")
    args = parser.parse_args()
    sys.path.insert(0, str(args.handoff_tools.resolve()))
    from bake_monk import Model, raster

    repo = Path(__file__).resolve().parents[1]
    command = "import {MONK_FRAMES} from './public/scene3d/monk-lod.js'; console.log(JSON.stringify(MONK_FRAMES))"
    layout = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", command], cwd=repo))
    assert sha(args.glb.read_bytes()) == "c15aa662c1b43271c216da162b6527a5748fb5de20a9c27750e3e805e136e784"
    model = Model(args.glb)
    assert len(model.pos) == 1189 and len(model.idx) == 5454
    old_vat = (args.base_models / "monk-vat.bin").read_bytes()
    assert sha(old_vat) == "e2b07b81cd9b2d4988dd83422aea5574d514bda217cdcf2021eb664571b7ea42"
    old_atlas_bytes = (args.base_models / "monk-impostor-atlas.png").read_bytes()
    assert sha(old_atlas_bytes) == "db8bc67f40c2d3b0db13c75cb7aa3116fd202c47a1dbd94dbc257af5109b0540"

    clips = [c for c in layout["vat"]["clips"] if args.worship_v34 or c["name"] != "worshipV34"]
    format = layout["atlas"]
    cell, columns = format["cell"], format["columns"]
    last = clips[-1]
    end_cell = last["offset"] + last["atlasFrames"] * format["azimuths"] * format["elevations"]
    height = math.ceil(end_cell / columns) * cell
    old_frames = np.frombuffer(old_vat, dtype="<f2").reshape(86, 3072, 4)
    vat = np.zeros((sum(c["frames"] for c in clips), 3072, 4), dtype="<f2")
    vat[:len(old_frames)] = old_frames
    atlas = Image.new("RGBA", (format["width"], height))
    old_atlas = Image.open(io.BytesIO(old_atlas_bytes)).convert("RGBA")
    atlas.paste(old_atlas, (0, 0))
    color = np.array(Image.open(io.BytesIO(model.image)).convert("RGB"))
    vertex_count = len(model.pos)
    rise_start = old_frames[74, :2 * vertex_count, :3]
    sit_floor = float(rise_start[::2, 1].min())
    rise_minimum = None
    samples = np.load(args.samples)
    for clip in clips:
        if clip["legacy"]:
            continue
        name, start, frames = clip["name"], clip["start"], clip["frames"]
        if name == "worshipV34":
            with np.load(args.worship_v34) as worship:
                positions, normals = worship["worship_p"], worship["worship_n"]
                assert worship["duration_s"].item() * 1000 == clip["ms"]
            assert positions.shape == normals.shape == (frames, vertex_count, 3)
            assert np.array_equal(positions[0], positions[-1])
            assert np.array_equal(normals[0], normals[-1])
            assert positions[:, :, 1].min() > -1e-7
        else:
            positions, normals = samples[name + "_p"], samples[name + "_n"]
            assert positions.shape == normals.shape == (24, vertex_count, 3)
        origin_y = format["worshipV34OriginY" if name == "worshipV34" else "originY"]
        assert np.isfinite(positions).all() and np.isfinite(normals).all()
        assert sha(positions.astype("<f2").tobytes()) == SAMPLES[name], name
        if name == "rise":
            # Keep the published base sit at time zero. Ease floor clearance up to the standing level.
            t = np.linspace(0, 1, len(positions))
            floor = sit_floor * (1 - t * t * (3 - 2 * t))
            positions[:, :, 1] += np.maximum(0, floor - positions[:, :, 1].min(axis=1))[:, None]
            positions[0], normals[0] = rise_start[::2], rise_start[1::2]
            positions[-1], normals[-1] = samples["idle_p"][0], samples["idle_n"][0]
            rise_minimum = float(positions[:, :, 1].min())
            assert rise_minimum >= sit_floor

        for i, (p, n) in enumerate(zip(positions[:frames], normals[:frames])):
            vat[start + i, :2 * vertex_count:2, :3] = p
            vat[start + i, 1:2 * vertex_count:2, :3] = n
        for sample, frame in enumerate(np.linspace(0, frames - 1, clip["atlasFrames"]).round().astype(int)):
            p, n = positions[frame], normals[frame]
            for ei, deg in enumerate((10, 40)):
                phi = math.radians(deg)
                for ai in range(format["azimuths"]):
                    theta = math.tau * ai / format["azimuths"]
                    right = np.array([math.cos(theta), 0, -math.sin(theta)])
                    up = np.array([-math.sin(theta) * math.sin(phi), math.cos(phi), -math.cos(theta) * math.sin(phi)])
                    xy = np.column_stack((cell / 2 + 75 * (p @ right), origin_y - 75 * (p @ up)))
                    assert xy.min() >= 0 and xy.max() <= cell, (name, frame, deg, ai)
                    image = Image.fromarray(raster(xy * 2, p @ np.cross(right, up), model.uv, n, model.idx, color, cell * 2))
                    image = image.resize((cell, cell), Image.Resampling.BOX)
                    assert image.getchannel("A").getbbox() is not None, (name, frame, deg, ai)
                    slot = clip["offset"] + (ei * format["azimuths"] + ai) * clip["atlasFrames"] + sample
                    atlas.paste(image, ((slot % columns) * cell, (slot // columns) * cell))

    vat_bytes = vat.tobytes()
    assert vat_bytes[:len(old_vat)] == old_vat
    assert atlas.crop((0, 0, *old_atlas.size)).tobytes() == old_atlas.tobytes()
    by_name = {c["name"]: c for c in clips}
    rise = by_name["rise"]
    assert np.array_equal(vat[rise["start"]], old_frames[74])
    assert np.array_equal(vat[rise["start"] + rise["frames"] - 1], vat[by_name["idle"]["start"]])
    args.output.mkdir(parents=True, exist_ok=False)
    (args.output / "monk-vat.bin").write_bytes(vat_bytes)
    atlas.save(args.output / "monk-impostor-atlas.png")
    for asset in sorted(args.output.iterdir()):
        print(asset.name, asset.stat().st_size, sha(asset.read_bytes()))
    print("rise min y:", rise_minimum, "VAT rows:", len(vat) * 3, "atlas:", atlas.size)


if __name__ == "__main__":
    main()
