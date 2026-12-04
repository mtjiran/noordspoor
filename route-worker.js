import { Graph, plan, readGzip } from './router.js?v=1.2.0';

const network = readGzip('./data/netwerk.bin').then(data => {
  const graph = new Graph(data);
  self.postMessage({ type: 'ready', date: graph.date, links: graph.edges.length });
  return graph;
});
network.catch(error => self.postMessage({ type: 'load-error', message: error.message }));

self.onmessage = async ({ data }) => {
  if (data.type !== 'plan') return;
  const { id, input } = data;
  try {
    const graph = await network;
    const routes = plan(graph, input, progress => self.postMessage({ type: 'progress', id, progress }));
    self.postMessage({ type: 'routes', id, routes });
  } catch (error) {
    self.postMessage({ type: 'error', id, message: error.message });
  }
};
