-- CreateEnum
CREATE TYPE "JobAddedBy" AS ENUM ('USER', 'AGENT');

-- Hand-written: the only code that cleans up a post link. jobs.post_url_key is
-- generated from it, and the API calls it to look a link up, so the two can't
-- differ. It keeps any part it doesn't know: a missed match is safer than
-- treating two jobs as one.
-- To change it later, write a new migration that replaces the function, then
-- drops and re-adds the column. Stored values are not recalculated otherwise.
CREATE FUNCTION "clean_post_url"("link" TEXT) RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE STRICT PARALLEL SAFE
AS $$
DECLARE
    -- 1: host, 2: path, 3: ?query, 4: #fragment
    parts TEXT[] := regexp_match(link, '^https?://([^/?#]*)([^?#]*)(\?[^#]*)?(#.*)?$', 'i');
    host TEXT;
    query TEXT;
    fragment TEXT;
    -- Lowercase names. Names starting with utm_ are always dropped.
    tracking TEXT[] := ARRAY[
        'gclid', 'gbraid', 'wbraid', 'dclid', 'fbclid', 'msclkid', 'ttclid',
        'twclid', 'igsh', 'igshid', 'mc_cid', 'mc_eid', 'mkt_tok', '_ga', '_gl',
        '_hsenc', '_hsmi', 'li_fat_id', 'gh_src', 'lever-source', 'lever-origin'
    ];
BEGIN
    IF parts IS NULL THEN
        RETURN link;
    END IF;

    host := regexp_replace(lower(parts[1]), ':(80|443)$', '');
    host := regexp_replace(host, '^www\.', '');

    -- These names could identify the job on another site.
    IF host ~ '(^|\.)linkedin\.com$' THEN
        tracking := tracking || ARRAY[
            'trk', 'trackingid', 'refid', 'lipi', 'midtoken', 'midsig',
            'trkemail', 'position', 'pagenum', 'originalsubdomain'
        ];
    ELSIF host ~ '(^|\.)indeed\.com$' THEN
        tracking := tracking || ARRAY['from', 'tk', 'advn', 'xkcb'];
    ELSIF host ~ '(^|\.)naukri\.com$' THEN
        tracking := tracking || ARRAY['src', 'sid', 'xp', 'px'];
    END IF;

    -- Sorted, because the order of the parts doesn't matter.
    SELECT string_agg(param, '&' ORDER BY param COLLATE "C")
    INTO query
    FROM unnest(string_to_array(substr(parts[3], 2), '&')) AS param
    WHERE param <> ''
        AND lower(split_part(param, '=', 1)) NOT LIKE 'utm\_%'
        AND lower(split_part(param, '=', 1)) <> ALL (tracking);

    -- Some sites keep the job in the fragment (#/jobs/12), so only the text
    -- highlight that browsers add is dropped.
    fragment := nullif(regexp_replace(parts[4], ':~:.*$', ''), '#');

    RETURN 'https://' || host || rtrim(parts[2], '/')
        || coalesce('?' || query, '') || coalesce(fragment, '');
END;
$$;

-- AlterTable
-- Both columns are filled in for existing jobs. GENERATED is hand-written:
-- Prisma can't express it.
ALTER TABLE "jobs" ADD COLUMN     "added_by" "JobAddedBy" NOT NULL DEFAULT 'USER',
ADD COLUMN     "post_url_key" TEXT GENERATED ALWAYS AS ("clean_post_url"("post_url")) STORED;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "timezone" TEXT;

-- CreateTable
CREATE TABLE "access_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "last4" TEXT NOT NULL,
    "permissions" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "last_used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "access_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mcp_tool_calls" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token_id" TEXT,
    "tool" TEXT NOT NULL,
    "user_agent" TEXT,
    "input" JSONB,
    "result" TEXT NOT NULL,
    "error" TEXT,
    "job_id" TEXT,
    "duration_ms" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_tool_calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "access_tokens_token_hash_key" ON "access_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "access_tokens_user_id_idx" ON "access_tokens"("user_id");

-- CreateIndex
CREATE INDEX "mcp_tool_calls_user_id_created_at_idx" ON "mcp_tool_calls"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "mcp_tool_calls_created_at_idx" ON "mcp_tool_calls"("created_at");

-- AddForeignKey
ALTER TABLE "access_tokens" ADD CONSTRAINT "access_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mcp_tool_calls" ADD CONSTRAINT "mcp_tool_calls_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mcp_tool_calls" ADD CONSTRAINT "mcp_tool_calls_token_id_fkey" FOREIGN KEY ("token_id") REFERENCES "access_tokens"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mcp_tool_calls" ADD CONSTRAINT "mcp_tool_calls_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

