import { mkdir, writeFile } from "fs/promises";
import { readFile } from "node:fs/promises";
import { isNumberObject } from "node:util/types";

const openapi = JSON.parse(
  await readFile(new URL("../openapi.json", import.meta.url), "utf-8")
);


const targetDirectory = "src/lib/spotify/model";

async function generateSpotifyClient() {
  console.log("\nLaunched generate-spotify-client script");
  console.log('Generating Spotify client from OpenApi spec file...\n')
  await mkdir(targetDirectory, { recursive: true }); // Generate target directory

  const schemas = openapi.components.schemas;
  const typesToGenerate = Object.keys(schemas);

  for (const typeName of typesToGenerate) {
    const typeSchema = schemas[typeName];
    generateType(typeName, typeSchema);
  }
}

function generateType(typeName, typeSchema) {  
  console.log(`Generating type ${typeName}...`);

  const generatedCode = getGeneratedCode(typeName, typeSchema);

  writeFile(`${targetDirectory}/${typeName}.ts`, generatedCode);
}

function getGeneratedCode(typeName, typeSchema) {
  let imports = new Set(); 
  const generatedType = getGeneratedType(typeSchema,imports);
  const temp = Array.from(imports).join("\n");
  imports = []
  return `${temp != undefined ? temp : ""} \nexport type ${typeName} = ${generatedType};`;
}

function getGeneratedType(typeSchema,imports) {
  const schemaType = typeSchema.type;
  // TO DO: Generate typescript code from schema
  console.log('$ref', typeSchema.$ref);
  if (typeSchema.$ref != undefined){
    const nom = typeSchema.$ref.split("/").pop();
    imports.add(`import { ${nom} } from "./${nom}"; `);
    return `${nom}`;
  }

  if(typeSchema.allOf != undefined){
    let arr = [];
    for (const value of typeSchema.allOf){
      arr.push(`${getGeneratedType(value,imports)}`);
    }
    return arr.join(" & ");
  }

  if(typeSchema.oneOf != undefined){
    let arr = [];
    for (const value of typeSchema.oneOf){
      arr.push(`${getGeneratedType(value,imports)}`);
    }
    return `(${arr.join(" | ")})`;
  }
  console.log("type : " , schemaType)
  switch (schemaType) {
    case "number":
      return "number";
    case "integer":
     return "number";
    case "string":
      if (typeSchema.enum != undefined){
        return `"${typeSchema.enum.join('" | "')}"`
      }
      return "string";
    case "boolean":
      return "boolean";
    case "array":
      try{
        return `${getGeneratedType(typeSchema.items,imports)}[]`;
      }
      catch(error){
        console.log('error at array analysis : ', error);
      }

    case "object":
      if(typeSchema.properties != undefined){
        try{
          const props = Object.entries(typeSchema.properties)
          .map(([key, value]) => {
            const isOptional = !typeSchema.required?.includes(key);
            return `${key}${isOptional ? "?" : ""}: ${getGeneratedType(value,imports)}`;
          })
          .join("; ");
          return `{ ${props} }`;
        }
        catch(error){
          console.log('error at object analysis : ',error);
        }
      }
    default:
      return "";
  }
}

generateSpotifyClient();