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
import { CategoriesService } from './categories.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
  ApiCreatedResponse,
  ApiBody,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
} from '@nestjs/swagger';
import { RequestUser } from 'src/auth/request-user.decorator';
import { UserPrincipal } from 'src/auth/user-principal';
import { CategoryDto } from './dto/category.dto';

@ApiTags('Categories')
@Controller('categories')
export class CategoriesController {
  private readonly logger = new Logger(CategoriesController.name);

  constructor(private readonly categoriesService: CategoriesService) {}

  @ApiOperation({ summary: 'findAll' })
  @ApiOkResponse({ type: () => CategoryDto, isArray: true })
  @ApiScopes('categories:read')
  @Get()
  async findAll(@RequestUser() user: UserPrincipal): Promise<CategoryDto[]> {
    const categories = await this.categoriesService.findAllUserCategories(
      user.id,
    );

    return categories.map((category) => CategoryDto.fromDomain(category));
  }

  @ApiOperation({ summary: 'findOne' })
  @ApiOkResponse({ type: () => CategoryDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('categories:read')
  @Get(':id')
  async findOne(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<CategoryDto> {
    const category = await this.categoriesService.findUserCategory({
      id: id,
      user_id: user.id,
    });

    if (!category) {
      throw new NotFoundException(`Category with id ${id} not found`);
    }
    return CategoryDto.fromDomain(category);
  }

  @ApiOperation({ summary: 'create' })
  @ApiBadRequestResponse({ description: 'Invalid name or parent hierarchy' })
  @ApiNotFoundResponse({
    description: 'Parent category not found for this user',
  })
  @ApiCreatedResponse({ type: () => CategoryDto })
  @ApiBody({ type: () => CreateCategoryDto })
  @ApiScopes('categories:write')
  @Post()
  async create(
    @RequestUser() user: UserPrincipal,
    @Body() createCategoryDto: CreateCategoryDto,
  ): Promise<CategoryDto> {
    const category = await this.categoriesService.create({
      user_id: user.id,
      dto: createCategoryDto,
    });
    return CategoryDto.fromDomain(category);
  }

  @ApiOperation({ summary: 'createDefaultCategoriesForUser' })
  @ApiCreatedResponse({ type: () => CategoryDto, isArray: true })
  @Post('seed')
  async createDefaultCategoriesForUser(
    @RequestUser() user: UserPrincipal,
  ): Promise<CategoryDto[]> {
    const defaultCategories =
      await this.categoriesService.createDefaultCategoriesForUser(user.id);
    return defaultCategories.map((category) =>
      CategoryDto.fromDomain(category),
    );
  }

  @ApiOperation({ summary: 'update' })
  @ApiBadRequestResponse({ description: 'Invalid name or parent hierarchy' })
  @ApiConflictResponse({
    description: 'Move the subcategories before changing the parent',
  })
  @ApiNotFoundResponse({
    description: 'Category or parent not found for this user',
  })
  @ApiOkResponse({ type: () => CategoryDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiBody({ type: () => UpdateCategoryDto })
  @ApiScopes('categories:write')
  @Patch(':id')
  async update(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    const updatedCategory = await this.categoriesService.update({
      user_id: user.id,
      category_id: id,
      dto: updateCategoryDto,
    });
    return CategoryDto.fromDomain(updatedCategory);
  }

  @ApiOperation({ summary: 'remove' })
  @ApiConflictResponse({
    description: 'Category has subcategories or is used by budgets or rules',
  })
  @ApiNotFoundResponse({ description: 'Category not found for this user' })
  @ApiOkResponse({ type: () => CategoryDto })
  @ApiParam({ name: 'id', type: String, format: 'uuid' })
  @ApiScopes('categories:write')
  @Delete(':id')
  async remove(
    @RequestUser() user: UserPrincipal,
    @Param('id') id: string,
  ): Promise<CategoryDto> {
    const deletedCategory = await this.categoriesService.removeUserCategory({
      user_id: user.id,
      category_id: id,
    });

    return CategoryDto.fromDomain(deletedCategory);
  }
}
