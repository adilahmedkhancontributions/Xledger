"use client";

import { useEffect, useState } from "react";

export function Greeting({ name }: { name: string }) {
  const [g, setG] = useState("Welcome");
  useEffect(() => {
    const h = new Date().getHours();
    setG(h < 5 ? "Good evening" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening");
  }, []);
  return (
    <h1 className="large-title">
      {g}, {name.split(" ")[0]}
    </h1>
  );
}
