---
title: Cat Breed Classifier API
emoji: 🐱
colorFrom: indigo
colorTo: purple
sdk: docker
pinned: false
app_port: 7860
---

# Cat Breed Classifier API

Backend API untuk klasifikasi ras kucing menggunakan **ConvNeXt-Tiny** (PyTorch).

## Endpoints

| Method | Endpoint | Keterangan |
|--------|----------|------------|
| GET | `/` | Info API |
| GET | `/health` | Health check |
| GET | `/classes` | Daftar 10 ras kucing |
| GET | `/accuracy` | Akurasi model per ras |
| POST | `/predict` | Prediksi ras dari gambar (login required) |
| POST | `/auth/register` | Daftar akun |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Info user aktif |

## Ras yang Didukung

Bengal, British Shorthair, Domestic Long Hair, Domestic Short Hair,
Maine Coon, Persian, Scottish Fold, Siamese, Sphynx, Turkish Angora

## Model

- Arsitektur: ConvNeXt-Tiny
- Training: 50.000+ gambar, 10 kelas
- Akurasi: ~91%
