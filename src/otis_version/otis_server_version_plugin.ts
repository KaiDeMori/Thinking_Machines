import { execFileSync } from "node:child_process";
import type { Plugin } from "vite";

import { otis_client_version_VQXZKJ } from "./otis_client_version";

const otis_server_version_file_name = "otis_server_version.json";

interface Otis_server_version {
  otis_version: string;
  commit_hash: string;
  working_tree_held_uncommitted_changes: boolean;
}

// The file states which build the server runs: its Otis version and the commit it was built from. It keeps a fixed name beside index.html, so it is found at the same address after every release.
export function otis_server_version_plugin(project_root: string): Plugin {
  return {
    name: "otis-server-version",
    apply: "build",
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: otis_server_version_file_name,
        source: `${JSON.stringify(read_otis_server_version(project_root), null, 2)}\n`,
      });
    },
  };
}

// A build from a working tree with uncommitted changes is not exactly its commit, so the file says so. An untracked file counts as an uncommitted change, since the build may read it.
function read_otis_server_version(project_root: string): Otis_server_version {
  return {
    otis_version: otis_client_version_VQXZKJ,
    commit_hash: run_git(project_root, ["rev-parse", "HEAD"]),
    working_tree_held_uncommitted_changes: run_git(project_root, ["--no-optional-locks", "status", "--porcelain"]) !== "",
  };
}

// Both git commands only read; `--no-optional-locks` keeps `git status` from refreshing the index while it reads.
function run_git(project_root: string, git_arguments: string[]): string {
  return execFileSync("git", git_arguments, { cwd: project_root, encoding: "utf8" }).trim();
}
