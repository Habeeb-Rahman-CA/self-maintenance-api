import {
  Controller,
  Get,
  Post,
  Param,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { DiagnosticsService } from './diagnostics.service';

@Controller('diagnostics')
export class DiagnosticsController {
  constructor(private readonly diagnosticsService: DiagnosticsService) {}

  @Post('investigate/:incidentId')
  @HttpCode(HttpStatus.OK)
  async investigate(@Param('incidentId') incidentId: string) {
    return this.diagnosticsService.investigateIncident(incidentId);
  }

  @Get('incident/:incidentId')
  async getDiagnostics(@Param('incidentId') incidentId: string) {
    return this.diagnosticsService.getDiagnosticsForIncident(incidentId);
  }

  @Get('evidence/:diagnosticId')
  async getEvidence(@Param('diagnosticId') diagnosticId: string) {
    return this.diagnosticsService.getDiagnosticEvidence(diagnosticId);
  }

  @Get('providers')
  async getProviders() {
    return {
      providers: this.diagnosticsService.getRegisteredProviders(),
    };
  }
}
