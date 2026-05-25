# Backend Setup Instructions

## Installing Required Dependencies

### Option 1: Quick Install (Recommended)

```bash
cd backend
pip install -r requirements.txt
```

### Option 2: Manual Install

If you're missing specific packages after the full requirements install:

```bash
pip install tensorflow tensorflow-hub opencv-python numpy flask flask-cors sqlalchemy
```

## Troubleshooting

### Segmentation Images Not Showing

**Symptom:** Segmentation mask and overlay images show as broken (404 errors)

**Cause:** Model 3 requires TensorFlow, which may not be installed.

**Fix:**

1. Check if TensorFlow is installed:
   ```bash
   pip list | findstr tensorflow
   ```

2. If missing, install it:
   ```bash
   pip install tensorflow
   ```

   > Note: TensorFlow can take 5-10 minutes to install on first run.

3. Restart the backend:
   ```bash
   python app.py
   ```

4. When the backend starts, you should see:
   ```
   ======================================================================
   AI MODELS STATUS
   ======================================================================
   Model 1 (Detection): ✓ LOADED
   Model 2 (Classification): ✓ LOADED
   Model 3 (Segmentation): ✓ LOADED
   ======================================================================
   ```

### Other Issues

- **Model files not found:** Ensure the `backend/models/` folder contains:
  - `best_efficientnet_b4_br35h.h5`
  - `model2_best.h5`
  - `final_model3_segmentation.h5`

- **Port already in use:** Change the port in `app.py` from 5000 to another port like 5001

---

## Model Status API

Check if all models are loaded at runtime:

```bash
curl http://localhost:5000/api/model-health
```

Should return:
```json
{
  "status": "ok",
  "models": {
    "model_1_detection": true,
    "model_2_classification": true,
    "model_3_segmentation": true
  }
}
```

If Model 3 shows `false`, install TensorFlow as described above.
