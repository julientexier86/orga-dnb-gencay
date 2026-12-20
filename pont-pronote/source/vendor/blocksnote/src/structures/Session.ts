import { type Workspace } from "@/types/authentication";
import { AES } from "@/structures/crypto/AES";
import { AuthenticationError } from "@/structures/errors/AuthenticationError";
import { Request } from "@/structures/network/Request";
import { RequestManager } from "@/structures/network/RequestManager";

export class Session {
  public manager = new RequestManager();

  public aes = new AES();

  constructor(
    public id: string,
    public source: string,
    public workspace: Workspace,
    public useCompression: boolean = false,
    public useEncryption: boolean = false,
    public useHttps: boolean = false
  ){}

  public static async create(source: string, workspace: Workspace): Promise<Session> {
    // PPMS-direct : paramètre « bydlg » (contournement de la délégation ENT) retiré volontairement.
    const endpoint = `${source}${workspace.url}?fd=1`;
    const response = await new Request().setEndpoint(endpoint).send();

    if (typeof response.data !== "string") {
      throw new AuthenticationError("Unexpected response type from Pronote");
    }

    // PPMS-direct : PRONOTE 2026.2 écrit {"h":123,...} (clés entre guillemets).
    const sessionId = response.data.match(/"?h"?\s*:\s*"?([^,)}"]+)/)?.[1];
    const hasCrA: boolean = response.data.match(/CrA/gm) ? true : false;
    const hasCoA: boolean = response.data.match(/CoA/gm) ? true : false;
    const useHttps: boolean = !(/http\s*:\s*true/.test(response.data));

    if (!sessionId) {
      throw new AuthenticationError("Unable to create a session for this instance");
    }

    return new Session(sessionId, source, workspace, hasCoA, hasCrA, useHttps);
  }
}
