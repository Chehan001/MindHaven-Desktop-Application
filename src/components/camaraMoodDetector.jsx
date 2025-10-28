import React, { useEffect, useRef } from 'react';
import * as tf from '@tensorflow/tfjs';
// optionally import face-api or your model

export default function CameraMoodDetector() {
  const videoRef = useRef();
  const canvasRef = useRef();
  let model;

  useEffect(() => {
    let running = true;
    async function start() {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      // load TF model (example: assume a model in public/models/emotion_model/model.json)
      model = await tf.loadLayersModel('/models/emotion_model/model.json');

      const interval = setInterval(async () => {
        if (!running) return;
        const width = 96, height = 96; // model input size
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(videoRef.current, 0, 0, width, height);
        const imgData = ctx.getImageData(0, 0, width, height);
        let tensor = tf.browser.fromPixels(imgData).resizeBilinear([48,48]).mean(2).expandDims(0).expandDims(-1).toFloat().div(255);
        const preds = model.predict(tensor);
        const arr = await preds.data();
        // map arr -> emotion label and stressScore
        const emotionIndex = arr.indexOf(Math.max(...arr));
        const labels = ['neutral','happy','sad','angry','surprised','fear','disgust']; // depends on model
        const emotion = labels[emotionIndex] || 'unknown';
        const stressScore = computeStressScore(arr, emotion); // convert to 0..1

        // Save to DB via preload bridge
        window.electronAPI.insertMoodLog({
          ts: Date.now(),
          stress_score: stressScore,
          emotion_label: emotion
        });
      }, 5000); // every 5s

      // clean up
      return () => {
        running = false;
        clearInterval(interval);
        stream.getTracks().forEach(t => t.stop());
      };
    }
    start();
  }, []);

  return (
    <div>
      <video ref={videoRef} width={320} height={240} style={{display:'block'}} autoPlay muted />
      <canvas ref={canvasRef} width={96} height={96} style={{display:'none'}} />
    </div>
  );
}

function computeStressScore(probsArr, emotion) {
  // simple mapping — tune empirically
  const negative = (probsArr[2] || 0) + (probsArr[3] || 0) + (probsArr[5] || 0);
  const neutral = probsArr[0] || 0;
  const score = Math.min(1, Math.max(0, negative * 1.2 + (1 - neutral) * 0.3));
  return Math.round(score * 100) / 100;
}
