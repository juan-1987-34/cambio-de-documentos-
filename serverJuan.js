const express = require("express");
const { ejecutarConsulta, TYPES } = require("./db");
const cors = require("cors");
const app = express();
const PORT = 3002;

app.use(cors());
app.use(express.json());


app.use(express.static("public"));


app.get("/", (req, res) => {
  res.sendFile(__dirname + "/public/index.html");
});

console.log(">>\nConectando a:Juan Amaya Instancia: MSSQLSERVER2022 Base: CeereSio");

app.post(
  "/ActualizarDocumento/:documentoOriginal/:documentoNuevo",
  async (req, res) => {
    try {
      const { documentoOriginal, documentoNuevo } = req.params;
      const docOriginalSinPuntos = documentoOriginal.replace(/\./g, "");
      const docNuevoSinPuntos = documentoNuevo.replace(/\./g, "");
      const aux = "aux";

      console.log("POST recibido con:", documentoOriginal, documentoNuevo);

      if (!documentoOriginal || !documentoNuevo) {
        return res.status(400).send("Ambos documentos son obligatorios.");
      }

      // if (!/^\d+$/.test(docNuevoSinPuntos)) {
      //   return res
      //     .status(400)
      //     .send("El documento bueno debe contener solo números.");
      // }

      // paso 1 verificar que el documento malo exista exactamente como está
      const documentoExiste = await new Promise((resolve, reject) => {
        const query = `SELECT COUNT(*) AS cantidad FROM Entidad WHERE [Documento Entidad] = @docOriginal`;
        ejecutarConsulta(
          query,
          [
            {
              nombre: "docOriginal",
              tipo: TYPES.VarChar,
              valor: documentoOriginal,
            },
          ],
          (fila) => {
            console.log(" Documento malo encontrado:", fila);
            resolve(fila.cantidad > 0);
          },
          null,
          (err) => reject("Error al verificar documento malo.")
        );
      });

      if (!documentoExiste) {
        return res
          .status(404)
          .send(" El documento ingresado no existe en la base de datos.");
      }

      // Paso 2: reemplazar en todas las tablas el documento bueno por AUX
      const actualizacionesPaso2 = [
        { tabla: "[Evaluación Entidad]", campo: "[Documento Entidad]" },
        { tabla: "CompromisoVI", campo: "[Entidad Atendida]" },
        { tabla: "[Evaluación Entidad Anexos]", campo: "[Documento Entidad]" },
        { tabla: "[Nota Crédito]", campo: "[Documento Entidad]" },
        { tabla: "[Nota Débito]", campo: "[Documento Entidad]" },
        { tabla: "[Documento Anexo]", campo: "[Documento Entidad]" },
        { tabla: "[Recibo de Caja]", campo: "[Documento Responsable]" },
        { tabla: "Factura", campo: "[Documento Paciente]" },
        { tabla: "Factura", campo: "[Documento Responsable]" },
        { tabla: "[Plan de Tratamiento]", campo: "[Documento Paciente]" },
        {
          tabla: "[Plan de Tratamiento Tratamientos]",
          campo: "[Documento Responsable]",
        },
        { tabla: "[Saldo Entidad]", campo: "[Documento Paciente]" },
        { tabla: "[Plan de Afiliación]", campo: "[Documento Afiliado]" },
        {
          tabla: "[Plan de Afiliación Beneficiarios]",
          campo: "[Documento Beneficiario]",
        },
      ];

      for (const { tabla, campo } of actualizacionesPaso2) {
        const query = `
        UPDATE ${tabla}
        SET ${campo} = '${aux}'
        WHERE REPLACE(${campo}, '.', '') = '${docOriginalSinPuntos}'
      `;
        await new Promise((resolve, reject) => {
          ejecutarConsulta(
            query,
            [],
            () => resolve(),
            null,
            (err) => {
              console.error(
                `Error actualizando ${tabla} (paso 2):`,
                err.message
              );
              reject(err);
            }
          );
        });
      }

      // Paso 3: Actualizar Entidad
      const updateEntidad = `
      UPDATE Entidad
      SET [Documento Entidad] = '${docNuevoSinPuntos}'
      WHERE [Documento Entidad] = '${documentoOriginal}'
    `;
      await new Promise((resolve, reject) => {
        ejecutarConsulta(updateEntidad, [], resolve, null, (err) => {
          console.error("Error actualizando Entidad (paso 3):", err.message);
          reject(err);
        });
      });

      // Paso 4: Insertar en tablas con FK el documento bueno
      const insercionesFK = [
        `INSERT INTO [Entidad Responsable] VALUES ('${docNuevoSinPuntos}')`,
        `INSERT INTO [Entidad Que Antendio] VALUES ('${docNuevoSinPuntos}')`,
        `INSERT INTO [Entidad Personal] VALUES ('${docNuevoSinPuntos}')`,
        `INSERT INTO [Entidad Entidad Primaria] VALUES ('${docNuevoSinPuntos}')`,
        `INSERT INTO [Entidad Usuario] VALUES ('${docNuevoSinPuntos}')`,
      ];

      for (const query of insercionesFK) {
        await new Promise((resolve, reject) => {
          ejecutarConsulta(query, [], resolve, null, (err) => {
            console.error("Error insertando en tabla FK:", err.message);
            reject(err);
          });
        });
      }

      // Paso 5: actualizar entidadiii
      const updateEntidadIII = `
      UPDATE entidadiii
      SET [Documento responsable] = '${docNuevoSinPuntos}'
      WHERE REPLACE([Documento responsable], '.', '') = '${docOriginalSinPuntos}'
    `;
      await new Promise((resolve, reject) => {
        ejecutarConsulta(updateEntidadIII, [], resolve, null, (err) => {
          console.error("Error actualizando entidadiii:", err.message);
          reject(err);
        });
      });

      // Paso 6: reemplazar en las mismas tablas ahora el aux por el documento bueno
      for (const { tabla, campo } of actualizacionesPaso2) {
        const query = `
        UPDATE ${tabla}
        SET ${campo} = '${docNuevoSinPuntos}'
        WHERE ${campo} = '${aux}'
      `;
        await new Promise((resolve, reject) => {
          ejecutarConsulta(query, [], resolve, null, (err) => {
            console.error(`Error reemplazando AUX en ${tabla}:`, err.message);
            reject(err);
          });
        });
      }

      return res
        .status(200)
        .send(
          ` Documento actualizado correctamente de ${documentoOriginal} a ${docNuevoSinPuntos}`
        );
    } catch (error) {
      console.error("Error general:", error);
      if (!res.headersSent) {
        return res.status(500).send(" Error durante la actualización.");
      }
    }
  }
);

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
