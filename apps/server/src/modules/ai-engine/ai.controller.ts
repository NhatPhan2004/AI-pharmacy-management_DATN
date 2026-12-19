import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import {
  AiAssistantDto,
  AiService,
  CreateReorderPlanDto,
  ExplainItemDto,
  ManagerAiOverviewQuery,
} from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('manager-overview')
  getManagerOverview(@Query() query: ManagerAiOverviewQuery) {
    return this.aiService.getManagerOverview(query);
  }

  @Post('explain-item')
  explainItem(@Body() body: ExplainItemDto) {
    return this.aiService.explainItem(body);
  }

  @Post('assistant')
  askAssistant(@Body() body: AiAssistantDto) {
    return this.aiService.askAssistant(body);
  }

  @Post('reorder-plans')
  createReorderPlan(@Body() body: CreateReorderPlanDto) {
    return this.aiService.createReorderPlan(body);
  }

  @Get('reorder-plans')
  getRecentReorderPlans() {
    return this.aiService.getRecentReorderPlans();
  }

  @Get('reorder-plans/:id')
  getReorderPlanDetail(@Param('id', ParseIntPipe) id: number) {
    return this.aiService.getReorderPlanDetail(id);
  }
}
