/*
 * Copyright Polytechnique Montreal and contributors
 *
 * This file is licensed under the MIT License.
 * License text available at https://opensource.org/licenses/MIT
 */
import { Knex } from 'knex';

const interviewsTbl = 'sv_interviews';
const indexName = 'idx_sv_interviews_response_is_completed';

/**
 * Add an index on the _isCompleted response field, which is used by the
 * validation list filter.
 */
export async function up(knex: Knex): Promise<unknown> {
    return knex.schema.table(interviewsTbl, (table: Knex.TableBuilder) => {
        table.index([knex.raw('("response"->>\'_isCompleted\')')], indexName);
    });
}

export async function down(knex: Knex): Promise<unknown> {
    return knex.schema.table(interviewsTbl, (table: Knex.TableBuilder) => {
        table.dropIndex([knex.raw('("response"->>\'_isCompleted\')')], indexName);
    });
}
