#!/bin/bash
# ── MedClaim AI — Quick Start Script ──────────────────────
set -e

echo "╔══════════════════════════════════╗"
echo "║     MedClaim AI — Startup        ║"
echo "╚══════════════════════════════════╝"

# Check model artifacts
if [ ! -f "model/artifacts/best_model.pt" ]; then
  echo ""
  echo "⚠  Model not trained yet. Running training first..."
  echo ""
  cd model
  python3 train.py
  cd ..
  echo "✅ Training complete!"
fi

echo ""
echo "▶ Starting FastAPI backend on http://localhost:8000"
cd backend
uvicorn main:app --reload --port 8000 &
BACKEND_PID=$!
cd ..

sleep 2

echo "▶ Starting React frontend on http://localhost:3000"
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

echo ""
echo "✅ Both services running!"
echo "   Frontend : http://localhost:3000"
echo "   API Docs : http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both..."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" INT
wait
