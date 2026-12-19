import React from "react";
import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout.jsx";
import ClassifierMetrics from "./pages/ClassifierMetrics.jsx";
import Dashboard from "./pages/Dashboard.jsx";
import KMeansMetrics from "./pages/KMeansMetrics.jsx";
import KMeansPredict from "./pages/KMeansPredict.jsx";
import Predict from "./pages/Predict.jsx";
import PredictAll from "./pages/PredictAll.jsx";
import RobotGame from "./pages/RobotGame.jsx";
import RobotMetrics from "./pages/RobotMetrics.jsx";

const CLASSIFIERS = ["decision-tree", "naive-bayes", "knn", "svm"];

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        {CLASSIFIERS.map((slug) => <Route key={slug} path={slug} element={<Predict slug={slug} />} />)}
        {CLASSIFIERS.map((slug) => <Route key={`${slug}-m`} path={`${slug}/metrics`} element={<ClassifierMetrics slug={slug} />} />)}
        <Route path="predict-all" element={<PredictAll />} />
        <Route path="kmeans" element={<KMeansPredict />} />
        <Route path="kmeans/metrics" element={<KMeansMetrics />} />
        <Route path="robot" element={<RobotGame />} />
        <Route path="robot/metrics" element={<RobotMetrics />} />
        <Route path="*" element={<div className="state">Page not found.</div>} />
      </Route>
    </Routes>
  );
}
