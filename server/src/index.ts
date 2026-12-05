import express from "express";
import dotenv from "dotenv";
import bodyParser from "body-parser";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
/* MIDDLEWARE */
import { authMiddleware } from "./middleware/authMiddleware";
/* ROUTE IMPORT */
import tenantRoutes from "./routes/tenantRoutes";
import managerRoutes from "./routes/managerRoutes";
import propertyRoutes from "./routes/propertyRoutes";
import leaseRoutes from "./routes/leaseRoutes";
import applicationRoutes from "./routes/applicationRoutes";
import { createAiRouter } from "./routes/aiRoutes";
import { parseTrustProxy } from "./lib/trustProxy";
/* CONSTANTS */
import { TENANT_ROLE, MANAGER_ROLE } from "./lib/constants";

/* CONFIGURATIONS */
dotenv.config();
const app = express();
// Behind a proxy, rate limits must key on the visitor's IP, not the proxy's.
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
if (trustProxy !== undefined) {
  app.set("trust proxy", trustProxy);
  console.log(`trust proxy: ${JSON.stringify(trustProxy)}`);
}
app.use(express.json());
app.use(helmet());
app.use(helmet.crossOriginResourcePolicy({ policy: "cross-origin" }));
app.use(morgan("common"));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: false }));
app.use(cors());

/* ROUTES */
app.get("/", (req, res) => {
  res.send({ home: "This is home route" });
});
app.use("/applications", applicationRoutes);
app.use("/properties", propertyRoutes);
app.use("/leases", leaseRoutes);
app.use("/ai", createAiRouter());
app.use("/tenants", authMiddleware([TENANT_ROLE]), tenantRoutes);
app.use("/managers", authMiddleware([MANAGER_ROLE]), managerRoutes);

/* SERVER */
const port = process.env.PORT || 3030;
app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
