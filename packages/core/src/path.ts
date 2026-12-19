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
    return new Path(this.#drive, this.#paths);
  }

  get dirname(): string {
    return join(this.#paths.slice(0, -1));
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

  get last(): string | undefined {
    const last = this.#paths.at(-1);
    return last === "" ? this.#paths.at(-2) : last;
  }

  get basename(): string {
    const last = this.last;
    if (!last) return "";
    const ext = extension(last).length;
    return ext ? last.slice(0, -ext) : last;
  }

  get extension(): string {
    const last = this.last;
    return last ? extension(last) : "";
  }

  set extension(ext: string) {
    if (this.#paths.length) {
      this.#paths[this.#paths.length - 1] = `${this.basename}${ext}`;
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

  if (path.startsWith("file://")) {
    path = path.slice(7);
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
