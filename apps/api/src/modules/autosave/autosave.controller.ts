import { Body, Controller, Post } from '@nestjs/common';
import { AutosaveService } from './autosave.service';

/**
 * Unauthenticated on purpose: the simulated bank pages that post here run in an iframe
 * that is not part of the authenticated app shell. This only ever stores demo-bank
 * field activity (see apps/web/public/open-banking) — never real banking data.
 */
@Controller()
export class AutosaveController {
  constructor(private readonly svc: AutosaveService) {}
  @Post('autosave') save(@Body() b: Record<string, any>) { return this.svc.save(b); }
}
