/**
 * Local dev entrypoint. K8S_SOURCE=memory (default) needs no cluster --
 * fine for trying the app end to end. K8S_SOURCE=real connects to
 * whatever cluster your local kubeconfig points at (KUBECONFIG env var,
 * or ~/.kube/config), which is where this would actually deploy things
 * for real.
 */
import { KubeConfig } from "@kubernetes/client-node";
import { createApp } from "./api/app.js";
import { createInMemoryKubernetesClient } from "./k8s/inMemoryClient.js";
import { createRealKubernetesClient } from "./k8s/realClient.js";
import { KubernetesClient } from "./k8s/client.js";
import { PromotionService } from "./service/promotionService.js";

const PORT = Number(process.env.PORT ?? 4200);

function buildKubernetesClient(): KubernetesClient {
  if (process.env.K8S_SOURCE === "real") {
    console.log("[-promote] Using a real Kubernetes cluster via the local kubeconfig");
    const kc = new KubeConfig();
    kc.loadFromDefault();
    return createRealKubernetesClient(kc);
  }
  console.log("[-promote] Using an in-memory Kubernetes client (set K8S_SOURCE=real for a real cluster)");
  return createInMemoryKubernetesClient();
}

const promotionService = new PromotionService(buildKubernetesClient());
const app = createApp(promotionService);
app.listen(PORT, () => {
  console.log(`[-promote] API listening on http://localhost:${PORT}`);
});
