import { ApiScopes } from 'src/auth/api-scopes.decorator';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { RulesService } from './rules.service';
import { CreateRuleDto } from './dto/create-rule.dto';
import { UpdateRuleDto } from './dto/update-rule.dto';
import { RuleDto } from './dto/rule.dto';
import { InvalidRulePatternsDto } from './dto/rule-pattern-error.dto';
import { ReorderRulesDto, ReorderConditionsDto } from './dto/reorder-rules.dto';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import {
  ApiBadRequestResponse,
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBody,
  ApiOkResponse,
  ApiParam,
} from '@nestjs/swagger';
import { RuleEvaluationResultDto } from './dto/rule-evaluation-result.dto';
import { TransactionsService } from '../transactions/transactions.service';
import { LimitsDto } from './dto/limits.dto';

@ApiTags('Categorization Rules')
@Controller('rules')
export class RulesController {
  private readonly logger = new Logger(RulesController.name);

  constructor(
    private readonly rulesService: RulesService,
    private readonly transactionsService: TransactionsService,
  ) {}

  @ApiBody({ type: () => CreateRuleDto })
  @ApiScopes('categories:write')
  @Post()
  @ApiOperation({ summary: 'Create a new categorization rule' })
  @ApiResponse({ status: 201, type: RuleDto })
  @ApiBadRequestResponse({
    type: InvalidRulePatternsDto,
    description: 'The rule is not valid',
  })
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() createRuleDto: CreateRuleDto,
  ): Promise<RuleDto> {
    const rule = await this.rulesService.create({
      userId: user.id,
      dto: createRuleDto,
    });

    this.logger.log(
      `Created new rule with ID ${rule.id} for user ${user.id}`,
      rule,
    );
    return RuleDto.fromEntity(rule);
  }

  @ApiScopes('categories:read')
  @Get()
  @ApiOperation({ summary: 'Get all categorization rules' })
  @ApiResponse({ status: 200, type: [RuleDto] })
  async findAll(@RequestUser() user: UserPrincipal): Promise<RuleDto[]> {
    const rules = await this.rulesService.findAll(user.id);
    this.logger.log(
      `Retrieved ${rules.length} rules for user ${user.id}`,
      rules,
    );
    return rules.map((rule) => RuleDto.fromEntity(rule));
  }

  @ApiOkResponse({
    schema: {
      type: 'object',
      required: ['fields'],
      properties: {
        fields: {
          type: 'array',
          items: {
            type: 'object',
            required: ['name', 'label', 'type', 'operators'],
            properties: {
              name: { type: 'string' },
              label: { type: 'string' },
              type: { type: 'string' },
              operators: {
                type: 'array',
                items: {
                  type: 'object',
                  required: ['value', 'label'],
                  properties: {
                    value: { type: 'string' },
                    label: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
  })
  @ApiScopes('categories:read')
  @Get('fields')
  @ApiOperation({ summary: 'Get available fields and operators for rules' })
  getFieldDefinitions() {
    return this.rulesService.getFieldDefinitions();
  }

  @ApiScopes('categories:read')
  @Get('limits')
  @ApiOperation({ summary: 'Get rules limits and error messages' })
  @ApiResponse({ status: 200, type: LimitsDto })
  getLimits() {
    return this.rulesService.getLimits();
  }

  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('categories:read')
  @Get(':id')
  @ApiOperation({ summary: 'Get a specific rule by ID' })
  @ApiResponse({ status: 200, type: RuleDto })
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<RuleDto> {
    const rule = await this.rulesService.findOne({ userId: user.id, id });
    return RuleDto.fromEntity(rule);
  }

  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: () => UpdateRuleDto })
  @ApiScopes('categories:write')
  @Patch(':id')
  @ApiOperation({ summary: 'Update a categorization rule' })
  @ApiResponse({ status: 200, type: RuleDto })
  @ApiBadRequestResponse({
    type: InvalidRulePatternsDto,
    description: 'The rule is not valid',
  })
  async update(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
    @Body() updateRuleDto: UpdateRuleDto,
  ): Promise<RuleDto> {
    const rule = await this.rulesService.update(user.id, id, updateRuleDto);
    return RuleDto.fromEntity(rule);
  }

  @ApiOkResponse({ type: () => RuleDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('categories:write')
  @Delete(':id')
  @ApiOperation({ summary: 'Delete a categorization rule' })
  async remove(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<RuleDto> {
    const deleted = await this.rulesService.remove(user.id, id);
    if (!deleted) {
      throw new NotFoundException(`Rule with ID "${id}" not found`);
    }
    return RuleDto.fromEntity(deleted);
  }

  @ApiBody({ type: () => ReorderRulesDto })
  @ApiScopes('categories:write')
  @Post('reorder')
  @ApiOperation({ summary: 'Reorder categorization rules' })
  @ApiResponse({
    status: 200,
    type: [RuleDto],
    description: 'The submitted rules in their new order',
  })
  async reorderRules(
    @RequestUser() user: UserPrincipal,
    @Body() reorderDto: ReorderRulesDto,
  ): Promise<RuleDto[]> {
    const rules = await this.rulesService.reorderRules(
      user.id,
      reorderDto.ruleIds,
    );
    // The service returns every rule. Answer with the ones that were sent: a
    // token that may not read rules must not learn about the others.
    const submitted = new Set(reorderDto.ruleIds);
    return rules
      .filter((rule) => submitted.has(rule.id))
      .map((rule) => RuleDto.fromEntity(rule));
  }

  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: () => ReorderConditionsDto })
  @ApiScopes('categories:write')
  @Post(':id/conditions/reorder')
  @ApiOperation({ summary: 'Reorder conditions within a rule' })
  @ApiResponse({ status: 200, type: RuleDto })
  async reorderConditions(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
    @Body() reorderDto: ReorderConditionsDto,
  ): Promise<RuleDto> {
    const rule = await this.rulesService.reorderConditions(
      user.id,
      id,
      reorderDto.conditionIds,
    );
    return RuleDto.fromEntity(rule);
  }

  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('categories:read', 'transactions:read')
  @Get('evaluate/:id')
  @ApiOperation({ summary: 'Evaluate a transaction by ID against all rules' })
  @ApiResponse({ status: 200, type: RuleEvaluationResultDto })
  async evaluateTransactionById(
    @RequestUser() user: UserPrincipal,
    @Param('id') transactionId: string,
  ): Promise<RuleEvaluationResultDto> {
    const transaction = await this.transactionsService.findUserTransaction({
      userId: user.id,
      transactionId,
    });
    if (!transaction) {
      throw new NotFoundException(
        `Transaction with ID "${transactionId}" not found`,
      );
    }
    const result = await this.rulesService.evaluateTransaction({
      userId: user.id,
      transaction,
    });

    return {
      categoryId: result.categoryId,
      matchedRuleId: result.matchedRuleId,
    };
  }
}
