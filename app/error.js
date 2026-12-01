"use client";

export default function Error({ error, reset }) {
  return (
    <>
      <h1>Data could not load</h1>
      <p className="muted">
        The page could not read the database. Check in Vercel that MONGODB_URI is set (read-only user), and in
        MongoDB Atlas that Network Access has 0.0.0.0/0 as Active.
      </p>
      <p className="small muted">{error?.message?.includes("MONGODB_URI") ? error.message : "Connection error"}</p>
      <button onClick={() => reset()}>Try again</button>
    </>
  );
}
