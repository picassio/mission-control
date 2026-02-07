/**
 * OpenClaw config sync: add/remove agents from openclaw.json
 */

import {
  readConfig as readOpenClawConfig,
  writeConfig as writeOpenClawConfig,
} from "../shared/openclaw";

export function addAgentToOpenClaw(
  agentId: string,
  workspacePath: string,
  isDefault: boolean,
): void {
  const config = readOpenClawConfig();
  if (!config.agents) config.agents = { list: [] };
  if (!config.agents.list) config.agents.list = [];

  const existing = config.agents.list.find((a) => a.id === agentId);
  if (existing) {
    existing.workspace = workspacePath;
    existing.default = isDefault;
  } else {
    config.agents.list.push({ id: agentId, default: isDefault, workspace: workspacePath });
  }

  if (isDefault) {
    config.agents.list.forEach((a) => {
      if (a.id !== agentId) a.default = false;
    });
  }

  writeOpenClawConfig(config);
}

export function removeAgentFromOpenClaw(agentId: string): void {
  const config = readOpenClawConfig();
  if (!config.agents?.list) return;

  const index = config.agents.list.findIndex((a) => a.id === agentId);
  if (index !== -1) {
    config.agents.list.splice(index, 1);
    writeOpenClawConfig(config);
  }
}
