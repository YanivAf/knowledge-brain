"use client";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <>
      <h1>Something went wrong</h1>
      <p>This page could not be shown.</p>
      <p>
        <a href="/">Back home</a>
      </p>
      <button type="button" onClick={() => reset()}>Try again</button>
    </>
  );
}
