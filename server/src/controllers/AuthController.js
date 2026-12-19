// PA3 AuthController: POST /api/auth/login. POST /api/auth/register (UC-01) is not part of this change.
export class AuthController {
  constructor({ authService }) {
    this.authService = authService;
  }

  login = async (req, res) => {
    const { email, password } = req.body ?? {};
    res.json(await this.authService.login(email, password));
  };
}
