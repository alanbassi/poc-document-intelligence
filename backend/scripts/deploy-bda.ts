import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {
  BedrockDataAutomationClient,
  CreateBlueprintCommand,
  CreateDataAutomationProjectCommand,
  ListBlueprintsCommand,
  ListDataAutomationProjectsCommand,
  UpdateBlueprintCommand,
  UpdateDataAutomationProjectCommand,
} from '@aws-sdk/client-bedrock-data-automation';
import type { StandardOutputConfiguration } from '@aws-sdk/client-bedrock-data-automation';

const projectName = 'poc-document-intelligence';
const documentBlueprintName = 'poc-identity-document';
const imageBlueprintName = 'poc-identity-image';
const root = new URL('../../bda/', import.meta.url);
const client = new BedrockDataAutomationClient({ region: process.env.AWS_REGION ?? 'us-east-1' });
const standardOutputConfiguration: StandardOutputConfiguration = {
  document: {
    extraction: {
      granularity: { types: ['DOCUMENT'] },
      boundingBox: { state: 'DISABLED' },
    },
    generativeField: { state: 'DISABLED' },
    outputFormat: {
      textFormat: { types: ['PLAIN_TEXT'] },
      additionalFileFormat: { state: 'DISABLED' },
    },
  },
  image: {
    extraction: {
      category: { state: 'DISABLED' },
      boundingBox: { state: 'DISABLED' },
    },
    generativeField: { state: 'DISABLED' },
  },
};

async function schema(fileName: string) {
  return readFile(fileURLToPath(new URL(fileName, root)), 'utf8');
}

async function findProject() {
  const response = await client.send(new ListDataAutomationProjectsCommand({ projectStageFilter: 'LIVE', maxResults: 100 }));
  return (response.projects ?? []).find((project) => project.projectName === projectName);
}

async function findBlueprint(name: string) {
  const response = await client.send(new ListBlueprintsCommand({ resourceOwner: 'ACCOUNT', blueprintStageFilter: 'LIVE', maxResults: 100 }));
  return (response.blueprints ?? []).find((blueprint) => blueprint.blueprintName === name);
}

async function ensureBlueprint(name: string, type: 'DOCUMENT' | 'IMAGE', fileName: string) {
  const existing = await findBlueprint(name);
  if (existing?.blueprintArn) {
    await client.send(new UpdateBlueprintCommand({
      blueprintArn: existing.blueprintArn,
      blueprintStage: 'LIVE',
      schema: await schema(fileName),
    }));
    return existing.blueprintArn;
  }
  const created = await client.send(new CreateBlueprintCommand({
    blueprintName: name,
    blueprintStage: 'LIVE',
    type,
    schema: await schema(fileName),
    tags: [{ key: 'Project', value: projectName }],
  }));
  if (!created.blueprint?.blueprintArn) throw new Error(`BDA did not return the ${name} ARN.`);
  return created.blueprint.blueprintArn;
}

async function ensureProject() {
  const existing = await findProject();
  if (existing?.projectArn) return existing.projectArn;
  const created = await client.send(new CreateDataAutomationProjectCommand({
    projectName,
    projectDescription: 'PoC for Brazilian identity-document extraction.',
    projectType: 'ASYNC',
    projectStage: 'LIVE',
    standardOutputConfiguration,
    tags: [{ key: 'Project', value: projectName }],
  }));
  if (!created.projectArn) throw new Error('BDA did not return the project ARN.');
  return created.projectArn;
}

const documentBlueprintArn = await ensureBlueprint(documentBlueprintName, 'DOCUMENT', 'identity-document-document-blueprint.schema.json');
const imageBlueprintArn = await ensureBlueprint(imageBlueprintName, 'IMAGE', 'identity-document-image-blueprint.schema.json');
const projectArn = await ensureProject();

await client.send(new UpdateDataAutomationProjectCommand({
  projectArn,
  projectStage: 'LIVE',
  standardOutputConfiguration,
  customOutputConfiguration: {
    blueprints: [
      { blueprintArn: documentBlueprintArn, blueprintStage: 'LIVE' },
      { blueprintArn: imageBlueprintArn, blueprintStage: 'LIVE' },
    ],
  },
}));

console.log(JSON.stringify({ BDA_PROJECT_ARN: projectArn, BDA_DOCUMENT_BLUEPRINT_ARN: documentBlueprintArn, BDA_IMAGE_BLUEPRINT_ARN: imageBlueprintArn }, null, 2));
