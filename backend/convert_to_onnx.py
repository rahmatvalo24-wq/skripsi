"""
convert_to_onnx.py — Konversi best_model.pth ke best_model.onnx (INT8 quantized)
=================================================================================
Jalankan SEKALI:
    venv_onnx\Scripts\python.exe backend\convert_to_onnx.py

Output: backend/training/checkpoints/best_model.onnx (~28-35 MB, INT8)
"""

import warnings
from pathlib import Path

import torch
import torch.nn as nn
from torchvision import models

CKPT_PATH = Path(__file__).parent / "training" / "checkpoints" / "best_model.pth"
ONNX_PATH = Path(__file__).parent / "training" / "checkpoints" / "best_model.onnx"

CLASS_NAMES = [
    "Bengal", "British Shorthair", "Domestic Long Hair",
    "Domestic Short Hair", "Maine Coon", "Persian",
    "Scottish Fold", "Siamese", "Sphynx", "Turkish Angora",
]


def build_model(num_classes=10, dropout=0.3):
    m = models.convnext_tiny(weights=None)
    in_features = m.classifier[2].in_features
    m.classifier = nn.Sequential(
        m.classifier[0], m.classifier[1],
        nn.LayerNorm(in_features),
        nn.Dropout(p=dropout),
        nn.Linear(in_features, num_classes),
    )
    return m


def main():
    print(f"[1/5] Loading checkpoint: {CKPT_PATH}")
    if not CKPT_PATH.exists():
        raise FileNotFoundError(f"Tidak ditemukan: {CKPT_PATH}")

    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        ckpt = torch.load(str(CKPT_PATH), map_location="cpu", weights_only=False)

    class_names = ckpt.get("class_names", CLASS_NAMES)
    dropout     = ckpt.get("dropout", 0.3)
    print(f"       epoch={ckpt.get('epoch',0)}, val_acc={ckpt.get('val_acc',0):.2f}%")

    print("[2/5] Build model & load weights...")
    model = build_model(len(class_names), dropout)
    model.load_state_dict(ckpt.get("model_state_dict", ckpt), strict=True)
    model.eval()

    # ── Step 1: Export FP32 ke file sementara ─────────────────────────────────
    print("[3/5] Export FP32 ONNX...")
    tmp_path = ONNX_PATH.parent / "_tmp_fp32.onnx"
    if tmp_path.exists():
        tmp_path.unlink()
    # Bersihkan semua file lama
    for f in ONNX_PATH.parent.glob("best_model.onnx*"):
        f.unlink()
    for f in (ONNX_PATH.parent / "weights").glob("*") if (ONNX_PATH.parent / "weights").exists() else []:
        f.unlink()

    dummy = torch.randn(1, 3, 224, 224)
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        torch.onnx.export(
            model, (dummy,), str(tmp_path),
            export_params=True, opset_version=17,
            do_constant_folding=True,
            input_names=["input"], output_names=["output"],
            dynamic_axes={"input": {0: "batch_size"}, "output": {0: "batch_size"}},
            dynamo=False,
        )
    fp32_mb = tmp_path.stat().st_size / 1024 / 1024
    print(f"       FP32 size: {fp32_mb:.1f} MB")

    # ── Step 2: Quantize INT8 ─────────────────────────────────────────────────
    print("[4/5] Quantize ke INT8 (static → dynamic)...")
    try:
        from onnxruntime.quantization import quantize_dynamic, QuantType
        quantize_dynamic(
            str(tmp_path),
            str(ONNX_PATH),
            weight_type=QuantType.QInt8,
        )
        tmp_path.unlink(missing_ok=True)
        final_mb = ONNX_PATH.stat().st_size / 1024 / 1024
        print(f"       INT8 size: {final_mb:.1f} MB")
        source = "INT8 quantized"
    except Exception as e:
        print(f"       Quantization gagal ({e}), pakai FP32...")
        tmp_path.rename(ONNX_PATH)
        final_mb = ONNX_PATH.stat().st_size / 1024 / 1024
        source = "FP32"

    print(f"\n[5/5] Selesai!")
    print(f"       Output : {ONNX_PATH}")
    print(f"       Format : {source}")
    print(f"       Ukuran : {final_mb:.1f} MB")

    if final_mb > 99:
        print(f"\n⚠  Masih >99MB! Coba jalankan ulang — quantization mungkin gagal.")
    else:
        print(f"✅ Ukuran aman untuk GitHub (<100MB) — siap push!")


if __name__ == "__main__":
    main()
