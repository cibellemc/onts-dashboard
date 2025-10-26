const fs = require("fs");
const path = require("path");

const HUAWEI_FILE = path.join(__dirname, "inputs", "OntInfo - Huawei.txt");
const ZTE_SN_FILE = path.join(__dirname, "inputs", "OntInfo - ZTE - SNs.txt");
const ZTE_STATE_FILE = path.join(
  __dirname,
  "inputs",
  "OntInfo - ZTE - SNs - State.txt"
);

function cleanZteLines(content) {
  const lines = content.split(/\r?\n/);
  const processedLines = [];
  let currentLine = "";

  const lineStartRegex = /^\s*((gpon-onu_)?\d+\/\d+\/\d+:\d+)/;

  for (const line of lines) {
    const trimmedLine = line.trim();

    // ignora cabeçalho
    if (
      !trimmedLine ||
      trimmedLine.startsWith("---") ||
      trimmedLine.toLowerCase().startsWith("onuindex") ||
      trimmedLine.toLowerCase().startsWith("c320_") ||
      trimmedLine.toLowerCase().startsWith("onu number:")
    ) {
      continue;
    }

    if (lineStartRegex.test(trimmedLine)) {

        if (currentLine) {
        processedLines.push(currentLine);
      }
      currentLine = trimmedLine;
    } else if (currentLine) {

      currentLine += " " + trimmedLine.replace(/\\s*/, '');
    }
  }
  
  if (currentLine) {
    processedLines.push(currentLine);
  }
  
  return processedLines.join("\n");
}

function parseHuawei(content) {
  const results = [];
  const vendor = "Huawei";
  const regex =
    /^\s*(\d+)\/\s*(\d+)\/\s*(\d+)\s+(\d+)\s+([0-9A-Fa-f]+)\s+\w+\s+(\w+)/gm;
  let match;
  while ((match = regex.exec(content)) !== null) {
    results.push({
      slot: parseInt(match[2]),
      port: parseInt(match[3]),
      ont_id: parseInt(match[4]),
      sn: match[5],
      state: match[6],
      vendor: vendor,
    });
  }
  return results;
}


function parseZTE(snContent, stateContent) {
  const results = [];
  const vendor = "ZTE";

  const cleanedSnContent = cleanZteLines(snContent);
  const cleanedStateContent = cleanZteLines(stateContent);

  const snArray = [];
  const snRegexString = "^(gpon-onu_\\d+/\\d+/\\d+:\\d+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)";
  const snRegex = new RegExp(snRegexString, "gm");
  
  let snMatch;
  while ((snMatch = snRegex.exec(cleanedSnContent)) !== null) {
    const [_, onuIndex, type, mode, authInfo, state] = snMatch;
    snArray.push({ onuIndex, authInfo }); 
  }

  const stateMap = new Map();
  const stateRegexString = "^(\\d+/\\d+/\\d+:\\d+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)";
  const stateRegex = new RegExp(stateRegexString, "gm");

  let stateMatch;
  while ((stateMatch = stateRegex.exec(cleanedStateContent)) !== null) {
    const [_, onuIndex, adminState, omccState, phaseState] = stateMatch;
    stateMap.set(onuIndex, phaseState); 
  }

  for (const snInfo of snArray) {
    const normalizedKey = snInfo.onuIndex.replace('gpon-onu_', '');
    
    const phaseState = stateMap.get(normalizedKey) || 'unknown'; 
    
    // 1. SN 
    const sn = snInfo.authInfo.replace('SN:', '');
    
    // 2. slot, port, ont_id
    const keyRegex = /^(\d+)\/(\d+)\/(\d+):(\d+)/;
    const keyMatch = normalizedKey.match(keyRegex);
    
    if (!keyMatch) continue; 

    const slotVal = parseInt(keyMatch[1]);
    const portVal = parseInt(keyMatch[2]);
    const ontIdVal = parseInt(keyMatch[4]);

    results.push({
      slot: slotVal,
      port: portVal,
      ont_id: ontIdVal,
      sn: sn,
      state: phaseState,
      vendor: vendor
    });
  }
  
  return results;
}

function parseAllFiles() {
  try {
    const huaweiContent = fs.readFileSync(HUAWEI_FILE, "utf8");
    const zteSnContent = fs.readFileSync(ZTE_SN_FILE, "utf8");
    const zteStateContent = fs.readFileSync(ZTE_STATE_FILE, "utf8");

    const huaweiResults = parseHuawei(huaweiContent);
    const zteResults = parseZTE(zteSnContent, zteStateContent);

    return huaweiResults.concat(zteResults);
  } catch (error) {
    console.error("Erro ao ler ou processar arquivos de input:", error.message);
    throw new Error("Falha ao processar arquivos estáticos.");
  }
}

// Exporta a função principal
module.exports = { parseAllFiles };