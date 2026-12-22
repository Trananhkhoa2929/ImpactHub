export class SandboxController {
  constructor({ sandboxService }) { this.service = sandboxService; }
  settings = async (_req, res) => { res.json(await this.service.settings()); };
  create = async (req, res) => {
    const result = await this.service.create(req.user.id, req.params.id, req.body, req.ip);
    res.status(result.replayed ? 200 : 201).json(result.session);
  };
  createTopUp = async (req, res) => {
    const result = await this.service.createTopUp(req.user.id, req.body, req.ip);
    res.status(result.replayed ? 200 : 201).json(result.session);
  };
  listTopUps = async (req, res) => { res.json(await this.service.listTopUps(req.user.id, req.query)); };
  get = async (req, res) => { res.json(await this.service.getMine(req.user.id, req.params.id)); };
  simulate = async (req, res) => { res.json(await this.service.simulate(req.user.id, req.params.id, req.body)); };
  ipn = async (req, res) => { res.json(await this.service.confirmIpn(req.query)); };
}
