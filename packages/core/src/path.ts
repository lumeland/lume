import { fromFileUrl, toFileUrl, posix } from "../deps/path.ts";
import { decodeURIComponentSafe } from "./utils/path.ts";

const WINDOWS_ABSOLUTE = /^\w:[\\/]/;
const EXTENSION = /\.\w+$/;

export default class Path {
  #drive: string | undefined;
  #path: string;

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

  static join(...paths: string[]): string {
    return posix.join(...paths.map(toPosix));
  }

  static dirname(path: string): string {
    return posix.dirname(toPosix(path));
  }

  static relative(from: string, to: string): string {
    return posix.relative(toPosix(from), toPosix(to));
  }

  static extension(path: string): string {
    return path.match(EXTENSION)?.[0].toLowerCase() ?? "";
  }

  static basename(path: string, extension?: string): string {
    return posix.basename(toPosix(path), extension);
  }

  static fromFileUrl(url: string | URL): string {
    return fromFileUrl(url);
  }

  static toFileUrl(path: string): URL {
    return toFileUrl(path);
  }

  private constructor(drive: string | undefined, path: string) {
    this.#drive = drive;
    this.#path = path;
  }

  clone(): Path {
    return new Path(this.#drive, this.#path);
  }

  get dirname(): string {
    return Path.dirname(this.#path);
  }

  toString() {
    return this.#path;
  }

  valueOf() {
    return this.#path;
  }

  get full(): string {
    return this.#drive ? `${this.#drive}:${this.#path}` : this.#path;
  }

  get url(): URL {
    return Path.toFileUrl(this.full);
  }

  get basename(): string {
    return Path.basename(this.#path, this.extension);
  }

  get extension(): string {
    return Path.extension(this.#path);
  }

  set extension(ext: string) {
    const length = this.extension.length;
    this.#path = `${length ? this.#path.slice(0, -length) : this.#path}${ext}`;
  }

  join(...paths: string[]): this {
    this.#path = Path.join(this.#path, ...paths);
    return this;
  }

  removeBase(base: string | Path): this {
    this.#drive = undefined;
    base = Path.create(base).toString();

    if (base.length > 1 && base.endsWith("/")) {
      base = base.slice(0, -1);
    }

    if (this.#path === base || this.#path.startsWith(base)) {
      this.#path = Path.join("/", this.#path.slice(base.length));
    }

    return this;
  }

  addBase(base: string | Path): this {
    if (typeof base === "string") {
      base = Path.create(base);
    }

    this.#drive = base.#drive;
    base = base.toString();

    if (!this.#path.startsWith(base)) {
      this.#path = Path.join(base, this.#path);
    }

    return this;
  }

  belongsTo(base: string | Path): boolean {
    base = Path.create(base).toString();

    if (base.length > 1 && base.endsWith("/")) {
      base = base.slice(0, -1);
    }

    return this.#path === base || this.#path.startsWith(base);
  }

  relativeTo(dest: string): string {
    return posix.relative(this.dirname, dest);
  }

  contains(base: string | Path): boolean {
    return Path.create(base).belongsTo(this);
  }
}

function parse(path: string): [string | undefined, string] {
  let drive: string | undefined;

  if (path.startsWith("file://")) {
    path = Path.fromFileUrl(path);
  }

  if (path.match(WINDOWS_ABSOLUTE)) {
    drive = path[0];
    path = path.slice(2);
  }

  path = Path.join("/", path);

  return [drive, path];
}

function toPosix(path: string): string {
  return path.replaceAll("\\", "/");
}
