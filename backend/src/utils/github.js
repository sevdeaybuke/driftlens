const { Octokit } = require("octokit");

function createOctokit(token) {
  return new Octokit({ auth: token });
}

async function fetchFileContent(token, owner, repo, path, branch = "master") {
  const octokit = createOctokit(token);
  try {
    const { data } = await octokit.rest.repos.getContent({ owner, repo, path, ref: branch });
    if (data.type !== "file") throw new Error(`${path} is not a file`);
    return {
      content: Buffer.from(data.content, "base64").toString("utf-8"),
      sha: data.sha,
      size: data.size,
    };
  } catch (err) {
    if (err.status === 404) throw new Error(`File not found: ${owner}/${repo}/${path}@${branch}`);
    throw err;
  }
}

// Fast YAML listing using Git Tree API (single request, no recursion)
async function listYamlFiles(token, owner, repo, branch = "master") {
  const octokit = createOctokit(token);
  try {
    const { data } = await octokit.rest.git.getTree({ owner, repo, tree_sha: branch, recursive: "1" });
    return data.tree
      .filter(item => item.type === "blob" && /\.(ya?ml)$/i.test(item.path))
      .map(item => item.path);
  } catch (err) {
    console.error(`listYamlFiles error (${owner}/${repo}@${branch}):`, err.message);
    return [];
  }
}

async function listBranches(token, owner, repo) {
  const octokit = createOctokit(token);
  const { data } = await octokit.rest.repos.listBranches({ owner, repo, per_page: 100 });
  return data.map(b => b.name);
}

async function listRepos(token) {
  const octokit = createOctokit(token);
  const { data } = await octokit.rest.repos.listForAuthenticatedUser({
    sort: "updated", per_page: 50, visibility: "all"
  });
  return data.map(r => ({ full_name: r.full_name, private: r.private, default_branch: r.default_branch }));
}

async function getLatestCommit(token, owner, repo, branch = "master") {
  const octokit = createOctokit(token);
  const { data } = await octokit.rest.repos.getCommit({ owner, repo, ref: branch });
  return { sha: data.sha, message: data.commit.message, date: data.commit.committer.date };
}

module.exports = { fetchFileContent, listYamlFiles, listBranches, listRepos, getLatestCommit };
