import type { ServerResponse } from "node:http";
import { describe, expect, it, vi } from "vitest";
import { Kernel } from "../src/kernel";
import { send } from "../src/response";
import { testConfig } from "./helpers";

describe("fermeture", () => {
  it("ferme les ressources une seule fois", async () => {
    const closer = vi.fn(async () => {});
    const kernel = new Kernel(testConfig);
    kernel.onClose(closer);
    await kernel.close();
    await kernel.close();
    expect(closer).toHaveBeenCalledOnce();
  });

  it("coupe la connexion si les en-têtes sont déjà partis", () => {
    const response = {
      writableEnded: false,
      headersSent: true,
      destroy: vi.fn(),
      setHeader: vi.fn(),
    };
    send(response as unknown as ServerResponse, 500, {});
    expect(response.destroy).toHaveBeenCalled();
    expect(response.setHeader).not.toHaveBeenCalled();
  });
});
