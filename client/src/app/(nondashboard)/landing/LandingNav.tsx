"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import { useGetAuthUserQuery } from "@/state/api";
import { scrollToSection } from "./motion";

const toSection = (id: string) => (e: MouseEvent<HTMLAnchorElement>) => {
  e.preventDefault();
  scrollToSection(id);
};

export default function LandingNav() {
  const { data: authUser } = useGetAuthUserQuery();
  const dashboard =
    authUser?.userRole?.toLowerCase() === "manager"
      ? "/managers/properties"
      : "/tenants/favorites";

  return (
    <header className="nav">
      <a className="brand" href="#top" onClick={toSection("top")}>
        rentify
      </a>
      <nav aria-label="Main">
        <a href="#how" onClick={toSection("how")}>
          How it works
        </a>
        <a href="#results" onClick={toSection("results")}>
          Listings
        </a>
        <Link href="/signup">For managers</Link>
        {authUser ? (
          <Link className="act" href={dashboard}>
            Dashboard
          </Link>
        ) : (
          <>
            <Link href="/signup">Sign up</Link>
            <Link className="act" href="/signin">
              Sign in
            </Link>
          </>
        )}
      </nav>
    </header>
  );
}
