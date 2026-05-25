const { Connection, Request, TYPES } = require("tedious");
const fs = require("fs");

const filePath = "C:/CeereSio/CRInfo.ini";
const fileContent = fs.readFileSync(filePath, "utf-8");

const dataSourceLine = fileContent
  .split("\n")
  .find((line) => line.includes("DataSource"));
const dataSourceValue = dataSourceLine.split("=")[1].split("\\")[0].trim();

const CatalogLine = fileContent
  .split("\n")
  .find((line) => line.trim().startsWith("Catalog="));
const CatalogLineValue = CatalogLine.split("=")[1].split("\\")[0].trim();

const config = {
  server: dataSourceValue,
  authentication: {
    type: "default",
    options: {
      userName: "CeereRIPS",
      password: "",
    },
  },
  options: {
    database: CatalogLineValue,
    encrypt: false,
    trustServerCertificate: true,
    rowCollectionOnRequestCompletion: false,
    validateBulkLoadParameters: false,
  },
};

function ejecutarConsulta(query, parametros = [], onResult, onDone, onError) {
  const connection = new Connection(config);

  connection.on("connect", (err) => {
    if (err) {
      console.error(" Error al conectar a la base de datos:", err.message);
      if (typeof onError === "function") onError(err);
      return;
    }

    console.log(" Conexión a la base de datos exitosa");

    const request = new Request(query, (err, rowCount) => {
      if (err) {
        if (typeof onError === "function") onError(err);
      }
    });

    let resultado = null;

    request.on("row", (columns) => {
      resultado = {};
      columns.forEach((col) => {
        resultado[col.metadata.colName] = col.value;
      });
    });

    request.on("requestCompleted", () => {
      if (typeof onResult === "function") onResult(resultado);
      if (typeof onDone === "function") onDone();
      connection.close();
    });

    parametros.forEach((param) => {
      request.addParameter(param.nombre, param.tipo, param.valor);
    });

    connection.execSql(request);
  });

  connection.on("error", (err) => {
    console.error(" Error en la conexión:", err.message);
    if (typeof onError === "function") onError(err);
  });
}

module.exports = { ejecutarConsulta, TYPES };
