import { posix } from "../deps/path.ts";
import { decodeURIComponentSafe } from "./utils/path.ts";

const SEPARATOR = /[\\/]/;
const WINDOWS_ABSOLUTE = /^\w:[\\/]/;
const EXTENSION = /\.\w+$/;

export default class Path {
  #drive: string | undefined;
  #paths: string[];

  static create(path: string | Path): Path {
    if (typeof path === "string") {
      const [d, p] = parse(path);
      return new Path(d, p);
    }

    return path;
  }

  static createDecoded(path: string): Path {
    return Path.create(decodeURIComponentSafe(path));
  }

  static join(path: string | Path, ...paths: string[]): string {
    return Path.create(path)
      .join(...paths)
      .toString();
  }

  static dirname(path: string): string {
    return Path.create(path).dirname;
  }

  static relative(from: string, to: string): string {
    return posix.relative(from, to);
  }

  static extension(path: string): string {
    return extension(path);
  }

  static basename(path: string, extension?: string): string {
    return posix.basename(path, extension);
  }

  static fromFileUrl(url: string | URL): string {
    return Path.create(url.toString()).full;
  }

  static toFileUrl(path: string | Path): URL {
    return Path.create(path).url;
  }

  private constructor(drive: string | undefined, paths: string[]) {
    this.#drive = drive;
    this.#paths = paths;
  }

  clone(): Path {
    return new Path(this.#drive, [...this.#paths]);
  }

  get dirname(): string {
    const paths = !this.#paths.at(-1) ? this.#paths.slice(0, -2) : this.#paths.slice(0, -1);

    return join(paths);
  }

  toString() {
    return join(this.#paths);
  }

  valueOf() {
    return this.toString();
  }

  get full(): string {
    return this.#drive ? `${this.#drive}:${this.toString()}` : this.toString();
  }

  get url(): URL {
    return new URL(`file://${this.full}`);
  }

  get basename(): string {
    let last = this.#paths.at(-1);
    if (!last) return this.#paths.at(-2) ?? "";
    const ext = extension(last).length;
    return ext ? last.slice(0, -ext) : last;
  }

  get extension(): string {
    let last = this.#paths.at(-1);
    return last ? extension(last) : "";
  }

  set extension(ext: string) {
    let last = this.#paths.at(-1);
    if (last) {
      const oldExt = extension(last).length;
      if (oldExt) last = last.slice(0, -oldExt);
      this.#paths[this.#paths.length - 1] = `${last}${ext}`;
    }
  }

  join(...paths: string[]): this {
    this.#paths = normalize([...this.#paths, ...paths.map((p) => p.split(SEPARATOR)).flat()]);
    return this;
  }

  removeBase(base: string | Path): this {
    base = Path.create(base);
    this.#drive = undefined;

    for (const path of base.#paths) {
      if (this.#paths[0] !== path) {
        break;
      }
      this.#paths.shift();
    }

    return this;
  }

  addBase(base: string | Path): this {
    base = Path.create(base);
    this.removeBase(base);
    this.#drive = base.#drive;
    this.#paths.unshift(...base.#paths);
    this.#paths = normalize(this.#paths);

    return this;
  }

  belongsTo(base: string | Path): boolean {
    base = Path.create(base);

    for (const [index, path] of base.#paths.entries()) {
      if (this.#paths[index] !== path) {
        return false;
      }
    }

    return true;
  }

  relativeTo(dest: string): string {
    return posix.relative(this.dirname, dest);
  }

  contains(base: string | Path): boolean {
    return Path.create(base).belongsTo(this);
  }
}

function parse(path: string): [string | undefined, string[]] {
  let drive: string | undefined;

  if (path.startsWith("file:///")) {
    path = path.slice(8);
  }

  if (path.match(WINDOWS_ABSOLUTE)) {
    drive = path[0];
    path = path.slice(2);
  }

  return [drive, normalize(path.split(SEPARATOR))];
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

function join(paths: string[]): string {
  return `/${paths.join("/")}`;
}

function extension(path: string): string {
  return path.match(EXTENSION)?.[0].toLowerCase() ?? "";
}
