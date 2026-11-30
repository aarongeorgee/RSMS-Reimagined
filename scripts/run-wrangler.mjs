import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const targets={api:{name:'rsms-reimagined',config:'wrangler.api.jsonc'},web:{name:'rsms-reimagined-web',config:'dist/server/wrangler.json'}};
export function deploymentSettings(target,environment=process.env){
 const spec=targets[target];if(!spec)throw Error('Expected api or web deployment target');
 // Workers Builds injects the frontend name even into commands deploying the API.
 // Set the verified target explicitly for each child; never publish the API as the web Worker.
 return {config:spec.config,env:{...environment,WRANGLER_CI_OVERRIDE_NAME:spec.name}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [, ,target,...args]=process.argv,spec=deploymentSettings(target);
 const result=spawnSync(process.execPath,[fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js',import.meta.url)),'deploy','--config',spec.config,...args],{stdio:'inherit',env:spec.env});
 if(result.error)throw result.error;process.exit(result.status??1);
}
