import { decodeURIComponentSafe } from "./utils/path.ts";

const SEPARATOR = /[\\/]/;
const WINDOWS_ABSOLUTE = /^\w:[\\/]/;
const EXTENSION = /\.\w+$/;

/**
 * Platform agnostic class to manage paths
 */
export class Path {
  drive: string | undefined;
  paths: string[];

  static create(path: string | Path): Path {
    if (typeof path === "string") {
      const [d, p] = parse(path);
      return new Path(d, normalize(p));
    }

    return path;
  }

  static createDecoded(path: string): Path {
    return Path.create(decodeURIComponentSafe(path));
  }

  static join(path: string | Path, ...paths: string[]): string {
    return Path.create(path).join(...paths).full;
  }

  static dirname(path: string | Path): string {
    return Path.create(path).fullDirname;
  }

  static relative(from: string | Path, to: string): string {
    return Path.create(from).relativeTo(to);
  }

  static extension(path: string): string {
    return extension(path);
  }

  static basename(path: string | Path, extension?: string): string {
    const { paths } = Path.create(path);
    const last = paths.at(-1);
    if (!last) return paths.at(-2) ?? "";
    if (extension && last.endsWith(extension)) {
      return last.slice(0, -extension.length);
    }
    return last;
  }

  static fromFileUrl(url: string | URL): string {
    return Path.create(url.toString()).full;
  }

  static toFileUrl(path: string | Path): URL {
    return Path.create(path).url;
  }

  private constructor(drive: string | undefined, paths: string[]) {
    this.drive = drive;
    this.paths = paths;
  }

  clone(): Path {
    return new Path(this.drive, [...this.paths]);
  }

  get dirname(): string {
    const paths = this.paths.filter(Boolean).slice(0, -1);

    return join(paths);
  }

  get fullDirname(): string {
    const paths = this.paths.filter(Boolean).slice(0, -1);

    return join(paths, this.drive);
  }

  toString() {
    return join(this.paths);
  }

  valueOf() {
    return this.toString();
  }

  get full(): string {
    return join(this.paths, this.drive);
  }

  get url(): URL {
    return new URL(`file://${this.full}`);
  }

  get basename(): string {
    const last = this.paths.at(-1);
    if (!last) return this.paths.at(-2) ?? "";
    const ext = extension(last).length;
    return ext ? last.slice(0, -ext) : last;
  }

  get extension(): string {
    let last = this.paths.at(-1);
    return last ? extension(last) : "";
  }

  set extension(ext: string) {
    let last = this.paths.at(-1);
    if (last) {
      const oldExt = extension(last).length;
      if (oldExt) last = last.slice(0, -oldExt);
      this.paths[this.paths.length - 1] = `${last}${ext}`;
    }
  }

  join(...paths: string[]): this {
    this.paths = normalize([...this.paths, ...paths.map((p) => parse(p)[1]).flat()]);
    return this;
  }

  removeBase(base: string | Path): this {
    base = Path.create(base);
    this.drive = undefined;

    for (const path of base.paths) {
      if (this.paths[0] !== path) {
        break;
      }
      this.paths.shift();
    }

    return this;
  }

  addBase(base: string | Path): this {
    base = Path.create(base);
    this.removeBase(base);
    this.drive = base.drive;
    this.paths.unshift(...base.paths);
    this.paths = normalize(this.paths);

    return this;
  }

  belongsTo(base: string | Path): boolean {
    base = Path.create(base);

    for (const [index, path] of base.paths.entries()) {
      if (!path) continue;
      if (this.paths[index] !== path) {
        return false;
      }
    }

    return true;
  }

  relativeTo(dest: string | Path): string {
    const from = this.paths.filter(Boolean).slice(0, -1);
    const to = Path.create(dest).paths.filter(Boolean);

    let common = 0;
    while (common < from.length && common < to.length && from[common] === to[common]) {
      common++;
    }

    return [...from.slice(common).map(() => ".."), ...to.slice(common)].join("/");
  }

  contains(base: string | Path): boolean {
    return Path.create(base).belongsTo(this);
  }
}

export default Path;

function parse(path: string): [string | undefined, string[]] {
  let drive: string | undefined;

  if (path.startsWith("file:///")) {
    path = path.slice(8);
  }

  if (path.match(WINDOWS_ABSOLUTE)) {
    drive = path[0];
    path = path.slice(2);
  }

  return [drive, path.split(SEPARATOR)];
}

function normalize(parts: string[]) {
  const result = [];

  for (const part of parts) {
    if (part === "..") result.pop();
    else if (part && part !== ".") result.push(part);
  }

  // Ends with /
  if (parts.at(-1) === "") {
    result.push("");
  }

  return result;
}

function join(paths: string[], drive?: string): string {
  const path = `/${paths.join("/")}`;
  return drive ? `${drive}:${path}` : path;
}

function extension(path: string): string {
  return path.match(EXTENSION)?.[0].toLowerCase() ?? "";
}
