import { Application, Request, Response } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { config } from '@config/index';
import { openApiDocument } from './openapi';

const DOCS_PATH = '/api-docs';
const SPEC_PATH = '/api-docs.json';

export function setupSwagger(app: Application): void {
  app.get(SPEC_PATH, (_req: Request, res: Response) => {
    res.json(openApiDocument);
  });

  app.use(
    DOCS_PATH,
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
    }),
    swaggerUi.serve,
    swaggerUi.setup(openApiDocument, {
      customSiteTitle: `${config.APP_NAME} API Docs`,
      swaggerOptions: {
        persistAuthorization: true,
        displayRequestDuration: true,
        filter: true,
        tryItOutEnabled: true,
      },
    }),
  );
}

export const swaggerPaths = {
  docs: DOCS_PATH,
  spec: SPEC_PATH,
} as const;
