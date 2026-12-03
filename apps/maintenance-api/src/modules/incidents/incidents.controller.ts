import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Param,
  Patch,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import {
  IncidentInput,
  IncidentUpdateInput,
  IncidentTimelineInput,
  CreateIncidentFromSignalInput,
  FingerprintInput,
} from '@bilet/incident-engine';

@Controller('incidents')
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createIncident(@Body() input: IncidentInput) {
    return this.incidentsService.createIncident(input);
  }

  @Post('from-signal')
  @HttpCode(HttpStatus.OK)
  async createFromSignal(@Body() input: CreateIncidentFromSignalInput) {
    return this.incidentsService.createIncidentFromSignal(input);
  }

  @Get()
  async getIncidents(
    @Query('applicationId') applicationId?: string,
    @Query('status') status?: string,
    @Query('severity') severity?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.incidentsService.getIncidents(
      applicationId,
      status as any,
      severity as any,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get(':id')
  async getIncident(@Param('id') id: string) {
    return this.incidentsService.getIncident(id);
  }

  @Patch(':id')
  async updateIncident(
    @Param('id') id: string,
    @Body() input: IncidentUpdateInput,
    @Query('actor') actor?: string,
  ) {
    return this.incidentsService.updateIncident(id, input, actor);
  }

  @Post(':id/resolve')
  async resolveIncident(
    @Param('id') id: string,
    @Body('resolutionNotes') resolutionNotes: string,
    @Query('actor') actor?: string,
  ) {
    if (!resolutionNotes) {
      throw new BadRequestException('resolutionNotes is required');
    }
    return this.incidentsService.resolveIncident(id, resolutionNotes, actor);
  }

  @Post(':id/close')
  async closeIncident(@Param('id') id: string, @Query('actor') actor?: string) {
    return this.incidentsService.closeIncident(id, actor);
  }

  @Post(':id/reopen')
  async reopenIncident(@Param('id') id: string, @Query('actor') actor?: string) {
    return this.incidentsService.reopenIncident(id, actor);
  }

  @Post(':id/assign')
  async assignIncident(
    @Param('id') id: string,
    @Body('assignedTo') assignedTo: string,
    @Query('actor') actor?: string,
  ) {
    if (!assignedTo) {
      throw new BadRequestException('assignedTo is required');
    }
    return this.incidentsService.assignIncident(id, assignedTo, actor);
  }

  @Post(':id/timeline')
  async addTimelineEvent(
    @Param('id') id: string,
    @Body() input: Omit<IncidentTimelineInput, 'incidentId'>,
    @Query('actor') actor?: string,
  ) {
    return this.incidentsService.addTimelineEvent({
      incidentId: id,
      ...input,
      actor,
    });
  }

  @Post(':id/note')
  async addNote(
    @Param('id') id: string,
    @Body('note') note: string,
    @Query('actor') actor?: string,
  ) {
    if (!note) {
      throw new BadRequestException('note is required');
    }
    return this.incidentsService.addNote(id, note, actor);
  }

  @Get('fingerprints')
  async getFingerprints(
    @Query('applicationId') applicationId: string,
    @Query('isActive') isActive?: string,
  ) {
    return this.incidentsService.getFingerprints(
      applicationId,
      isActive !== undefined ? isActive === 'true' : undefined,
    );
  }

  @Post('fingerprint')
  async generateFingerprint(@Body() input: any) {
    return {
      fingerprint: this.incidentsService.generateFingerprint(input),
    };
  }
}
