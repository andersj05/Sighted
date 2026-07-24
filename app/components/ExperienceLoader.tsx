"use client";

import { lazy, Suspense } from "react";

const ManhattanExperience = lazy(() =>
  import("./ManhattanExperience").then((module) => ({
    default: module.ManhattanExperience,
  })),
);

export function ExperienceLoader() {
  return (
    <Suspense
      fallback={
        <main className="experience-loading">
          <div className="loading-brand">Sighted</div>
          <div className="loading-orbit" aria-hidden="true" />
          <p>Preparing Manhattan in the light…</p>
        </main>
      }
    >
      <ManhattanExperience />
    </Suspense>
  );
}
