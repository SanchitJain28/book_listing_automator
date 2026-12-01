const fs = require("fs");
const path = require("path");

function resolveMovedInputPath(inputFile, projectRoot) {
  const absoluteInput = path.resolve(inputFile);
  if (fs.existsSync(absoluteInput)) {
    return { resolvedInput: inputFile, absoluteInput };
  }
  const relFromRoot = path.relative(projectRoot, absoluteInput);
  if (
    relFromRoot &&
    !relFromRoot.startsWith("..") &&
    !path.isAbsolute(relFromRoot) &&
    relFromRoot !== "input-data" &&
    !relFromRoot.startsWith(`input-data${path.sep}`)
  ) {
    const fallbackAbs = path.join(projectRoot, "input-data", relFromRoot);
    if (fs.existsSync(fallbackAbs)) {
      console.log(
        `ℹ️  Resolved moved input file: ${relFromRoot} -> ${path.relative(projectRoot, fallbackAbs)}`,
      );
      return {
        resolvedInput: path.isAbsolute(inputFile)
          ? fallbackAbs
          : path.relative(process.cwd(), fallbackAbs),
        absoluteInput: fallbackAbs,
      };
    }
  }
  return { resolvedInput: inputFile, absoluteInput };
}

function initScraper(scriptName, scraperFolder, stageSuffix, { namespaceOutput = false } = {}) {
  const rawInputFile = process.argv[2];
  if (!rawInputFile) {
    console.error(`Usage: node ${scriptName} <path-to-input.txt> [--headless]`);
    process.exit(1);
  }

  const projectRoot = path.resolve(__dirname, "..");
  const { resolvedInput: inputFile, absoluteInput } = resolveMovedInputPath(
    rawInputFile,
    projectRoot,
  );
  const isHeadless = process.argv.includes("--headless");
  const inputDataRoot = path.join(projectRoot, "input-data");

  let relativePath = path.relative(inputDataRoot, absoluteInput);

  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
    const fileName = path.basename(inputFile, path.extname(inputFile));
    const inputFolderName = path.basename(path.dirname(inputFile));
    relativePath = path.join(scraperFolder, `${inputFolderName}-${fileName}`);
  } else {
    const parsedPath = path.parse(relativePath);
    relativePath = path.join(parsedPath.dir, parsedPath.name);
    if (namespaceOutput) relativePath = path.join(scraperFolder, relativePath);
    stageSuffix = ".json";
  }

  const outputFilePath = path.join(
    __dirname,
    "..",
    "output",
    `${relativePath}${stageSuffix}`,
  );

  return { inputFile, isHeadless, outputFilePath };
}

module.exports = { initScraper, resolveMovedInputPath };
