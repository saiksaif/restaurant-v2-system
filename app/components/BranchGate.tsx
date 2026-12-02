"use client";

import { useEffect } from "react";
import { BranchSelector } from "./BranchSelector";

export function BranchGate({ branch }: { branch?: string }) {
  useEffect(() => {
    const storedBranch = window.localStorage.getItem("public_branch_slug");
    if (branch) {
      window.localStorage.setItem("public_branch_slug", branch);
      return;
    }
    if (storedBranch) {
      window.location.replace(`/menu?branch=${encodeURIComponent(storedBranch)}`);
      return;
    }
  }, [branch]);

  if (branch) return null;
  return <BranchSelector redirectPath="/menu" />;
}
