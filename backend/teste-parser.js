const fs = require("fs");
const path = require("path");

const LOG_SN_FILE = "./inputs/OntInfo - ZTE - SNs.txt";
const LOG_STATE_FILE = "./inputs/OntInfo - ZTE - SNs - State.txt";

function parseSnLog(logContent) {
  const results = [];
  // Regex para o arquivo "gpon-onu_..."
  const regexString =
    "^(gpon-onu_\\d+/\\d+/\\d+:\\d+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)";
  const regexFlags = "gm";

  const regex = new RegExp(regexString, regexFlags);
  let match;
  while ((match = regex.exec(logContent)) !== null) {
    const [_, onuIndex, type, mode, authInfo, state] = match;
    results.push({
      onuIndex, // Ex: "gpon-onu_1/1/1:1"
      type,
      mode,
      authInfo,
      state,
    });
  }
  return results;
}

/**
 * Faz o parse do log de States e retorna um Map para busca rápida.
 * A chave do Map será o onuIndex normalizado (ex: "1/1/1:1").
 */
function parseStateLog(logContent) {
  const stateMap = new Map();

  const regexString =
    "^(\\d+/\\d+/\\d+:\\d+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)[\\s\\u00A0]+(\\S+)";
  const regexFlags = "gm";

  const regex = new RegExp(regexString, regexFlags);

  let match;
  while ((match = regex.exec(logContent)) !== null) {
    // Captura os grupos
    // O grupo [4] captura o 'Phase State' (ex: OffLine, working).
    // O 1(GPON) é ignorado
    const [_, onuIndex, adminState, omccState, phaseState] = match;

    stateMap.set(onuIndex, {
      // Chave: "1/1/1:1"
      adminState,
      omccState,
      phaseState,
    });
  }
  return stateMap;
}

/**
 * Função principal que lê os arquivos e mescla os dados.
 */
function mesclarLogs() {
  let snContent, stateContent;

  // 1. Ler os arquivos
  try {
    const snFilePath = path.join(__dirname, LOG_SN_FILE);
    const stateFilePath = path.join(__dirname, LOG_STATE_FILE);

    snContent = fs.readFileSync(snFilePath, "utf8");
    stateContent = fs.readFileSync(stateFilePath, "utf8");
  } catch (err) {
    console.error("Erro ao ler um dos arquivos de log:", err.message);
    console.error(
      'Verifique se os arquivos "log_sn.txt" e "log_state.txt" existem na mesma pasta.'
    );
    return;
  }

  // 2. Fazer o parse de ambos
  const snArray = parseSnLog(snContent);
  const stateMap = parseStateLog(stateContent);

  console.log(`Logs de SN carregados: ${snArray.length}`);
  console.log(`Logs de State carregados: ${stateMap.size}`);

  // 3. Mesclar os dados
  const mergedResults = [];
  for (const snInfo of snArray) {
    // **A CHAVE DA MESCLAGEM:**
    // Normaliza a chave do arquivo de SN para bater com a chave do arquivo de State
    // "gpon-onu_1/1/1:1"  ->  "1/1/1:1"
    const normalizedKey = snInfo.onuIndex.replace("gpon-onu_", "");

    // Busca os dados de state no Map (busca O(1), muito rápida)
    const stateInfo = stateMap.get(normalizedKey);

    if (stateInfo) {
      // Combina os dois objetos se encontrou uma correspondência
      mergedResults.push({
        ...snInfo,
        ...stateInfo,
      });
    } else {
      // Mantém o dado do SN e adiciona 'unknown' para os states
      mergedResults.push({
        ...snInfo,
        adminState: "unknown",
        omccState: "unknown",
        phaseState: "unknown",
      });
    }
  }

  // 4. Exibir resultado final
  console.log(`\n--- DADOS MESCLADOS: ${mergedResults.length} ---`);
  console.log(JSON.stringify(mergedResults, null, 2));
}

// Executar a função principal
mesclarLogs();
