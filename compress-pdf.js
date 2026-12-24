#!/usr/bin/env node
"use strict";

const { spawnSync } = require("node:child_process");
const { randomBytes } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const LEVELS = {
  low: { resolution: 220, jpegQuality: 92 },
  medium: { resolution: 150, jpegQuality: 88 },
  high: { resolution: 100, jpegQuality: 82 },
};

function usage() {
  console.log("Usage: node compress-pdf.js <input.pdf> <output.pdf> [low|medium|high]");
  console.log("Default level: medium");
}

function formatSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function runGhostscript(args) {
  const command = process.env.GS || (process.platform === "win32" ? "gswin64c" : "gs");
  const result = spawnSync(command, args, {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    windowsHide: true,
  });

  if (result.error?.code === "ENOENT") {
    throw new Error("Ghostscript wasn't found. Install Ghostscript and ensure its executable is on PATH.");
  }
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const details = result.stderr?.trim();
    throw new Error(details || `Ghostscript exited with status ${result.status ?? "unknown"}.`);
  }
}

async function compress(inputArgument, outputArgument, levelName) {
  const inputPath = path.resolve(inputArgument);
  const outputPath = path.resolve(outputArgument);
  const level = LEVELS[levelName];
  if (!level) throw new Error(`Unknown compression level "${levelName}". Choose low, medium, or high.`);
  if (path.extname(inputPath).toLowerCase() !== ".pdf" ||
      path.extname(outputPath).toLowerCase() !== ".pdf") {
    throw new Error("Both input and output filenames must end in .pdf.");
  }

  const inputStat = await fs.stat(inputPath);
  if (!inputStat.isFile()) throw new Error("The input path must be a PDF file.");
  const inputRealPath = await fs.realpath(inputPath);
  const outputDirectory = await fs.realpath(path.dirname(outputPath));
  const resolvedOutputPath = path.join(outputDirectory, path.basename(outputPath));
  try {
    if (inputRealPath === await fs.realpath(resolvedOutputPath)) {
      throw new Error("The output must be different from the input; the source PDF is never overwritten.");
    }
    const outputStat = await fs.stat(resolvedOutputPath);
    if (outputStat.isDirectory()) throw new Error("The output path must be a PDF filename, not a directory.");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const temporaryPath = path.join(
    outputDirectory,
    `.${path.basename(outputPath)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp.pdf`,
  );
  const args = [
    "-sDEVICE=pdfwrite",
    "-dSAFER",
    "-dBATCH",
    "-dNOPAUSE",
    "-dQUIET",
    "-dCompatibilityLevel=1.7",
    "-dDetectDuplicateImages=true",
    "-dCompressFonts=true",
    "-dSubsetFonts=true",
    "-dDownsampleColorImages=true",
    "-dColorImageDownsampleType=/Bicubic",
    `-dColorImageResolution=${level.resolution}`,
    "-dColorImageDownsampleThreshold=1.0",
    "-dDownsampleGrayImages=true",
    "-dGrayImageDownsampleType=/Bicubic",
    `-dGrayImageResolution=${level.resolution}`,
    "-dGrayImageDownsampleThreshold=1.0",
    "-dDownsampleMonoImages=true",
    "-dMonoImageDownsampleType=/Subsample",
    `-dMonoImageResolution=${level.resolution}`,
    "-dAutoFilterColorImages=false",
    "-dColorImageFilter=/DCTEncode",
    "-dAutoFilterGrayImages=false",
    "-dGrayImageFilter=/DCTEncode",
    "-dAutoFilterMonoImages=false",
    "-dMonoImageFilter=/CCITTFaxEncode",
    `-dJPEGQ=${level.jpegQuality}`,
    `-sOutputFile=${temporaryPath}`,
    inputRealPath,
  ];

  let completed = false;
  try {
    runGhostscript(args);
    const outputStat = await fs.stat(temporaryPath);
    if (!outputStat.isFile() || outputStat.size === 0) {
      throw new Error("Ghostscript didn't produce a valid output file.");
    }
    await fs.rename(temporaryPath, resolvedOutputPath);
    completed = true;

    const change = ((1 - outputStat.size / inputStat.size) * 100).toFixed(1);
    const comparison = change >= 0 ? `${change}% smaller` : `${Math.abs(change).toFixed(1)}% larger`;
    console.log(
      `${levelName} (${level.resolution} DPI): ${formatSize(inputStat.size)} → ${formatSize(outputStat.size)} (${comparison})`,
    );
    console.log(`Saved ${resolvedOutputPath}`);
  } finally {
    if (!completed) {
      try {
        await fs.unlink(temporaryPath);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  }
}

async function main(args) {
  if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
    usage();
    return;
  }
  if (args.length < 2 || args.length > 3) {
    usage();
    process.exitCode = 2;
    return;
  }

  const level = args[2] || "medium";
  await compress(args[0], args[1], level);
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
