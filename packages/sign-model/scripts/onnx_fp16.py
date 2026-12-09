"""Stores sign_model.onnx's weights as float16, halving the file the app downloads.

Every float32 weight W becomes a float16 initializer W_fp16 followed by a
Cast(W_fp16 -> float32) node whose output keeps the old name W, so the graph
still computes in float32 and stays valid ONNX (onnxruntime runs it as before).
The app's parser (packages/sign-model/src/onnx.ts) follows those Cast nodes.

    python packages/sign-model/scripts/onnx_fp16.py apps/pwa/public/models/sign_model.onnx

Converts in place. Run it after every export from kaggle_pipeline.ipynb, then
bump MODEL_VERSION in apps/pwa/lib/assets.ts.
"""

import sys

import numpy as np
import onnx
from onnx import TensorProto, helper, numpy_helper


def to_fp16(model: onnx.ModelProto) -> onnx.ModelProto:
    graph = model.graph
    casts = []
    kept = []
    for init in graph.initializer:
        if init.data_type != TensorProto.FLOAT:
            kept.append(init)
            continue
        weights = numpy_helper.to_array(init)
        if not np.all(np.isfinite(weights.astype(np.float16))):
            raise SystemExit(f"{init.name} overflows float16")
        half = numpy_helper.from_array(weights.astype(np.float16), f"{init.name}_fp16")
        kept.append(half)
        casts.append(helper.make_node("Cast", [half.name], [init.name], to=TensorProto.FLOAT))
    if not casts:
        raise SystemExit("no float32 weights: already converted?")
    del graph.initializer[:]
    graph.initializer.extend(kept)
    nodes = list(graph.node)
    del graph.node[:]
    graph.node.extend(casts + nodes)
    onnx.checker.check_model(model)
    return model


def main(path: str) -> None:
    model = onnx.load(path)
    before = len(model.SerializeToString())
    data = to_fp16(model).SerializeToString()
    with open(path, "wb") as f:
        f.write(data)
    print(f"{path}: {before:,} -> {len(data):,} bytes")


if __name__ == "__main__":
    main(sys.argv[1])
