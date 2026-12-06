import { NextResponse } from "next/server";
import { runReproducibleBenchmarkSuite } from "@/lib/benchmark-suite";

export async function GET() {
  const result = runReproducibleBenchmarkSuite();
  return NextResponse.json(result);
}

export async function POST() {
  const result = runReproducibleBenchmarkSuite();
  return NextResponse.json(result);
}
