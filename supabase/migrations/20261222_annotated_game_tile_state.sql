alter table public.games add column if not exists tile_state jsonb;

-- Keep the previous RPC overload available for older application deployments.
create or replace function public.record_annotated_game_action(
  p_game_id uuid,
  p_owner_id uuid,
  p_player_id uuid,
  p_status text,
  p_board jsonb,
  p_bag jsonb,
  p_current_player_id uuid,
  p_pass_streak integer,
  p_ended_reason text,
  p_ended_by uuid,
  p_ended_at timestamptz,
  p_action_type text,
  p_move jsonb,
  p_words jsonb,
  p_hook text,
  p_score integer,
  p_rack_before jsonb,
  p_rack_after jsonb,
  p_update_rack boolean,
  p_board_after jsonb,
  p_pass_streak_after integer,
  p_turn_number integer,
  p_final_result jsonb,
  p_tile_state jsonb,
  p_expected_tile_state jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  locked_game public.games%rowtype;
  expected_turn_number integer;
begin
  select * into locked_game
  from public.games
  where id = p_game_id and owner_id = p_owner_id
  for update;

  if not found then
    raise exception 'game_state_conflict: game not found for owner';
  end if;

  if locked_game.tile_state is distinct from p_expected_tile_state then
    raise exception 'game_state_conflict: tile state changed';
  end if;

  if locked_game.status <> 'ongoing'
     or locked_game.current_player_id is distinct from p_player_id then
    raise exception 'game_state_conflict: game is no longer at the expected actor';
  end if;

  if not exists (
    select 1 from public.game_players
    where game_id = p_game_id and player_id = p_player_id
  ) then
    raise exception 'game_state_conflict: player is not in this game';
  end if;

  select coalesce(max(turn_number), 0) + 1 into expected_turn_number
  from public.turns
  where game_id = p_game_id;

  if p_action_type is not null and p_turn_number <> expected_turn_number then
    raise exception 'turn_conflict: expected turn number % but received %', expected_turn_number, p_turn_number;
  end if;

  update public.games
  set status = p_status,
      board = p_board,
      bag = p_bag,
      tile_state = p_tile_state,
      bag_empty_confirmed = case when p_tile_state is null then bag_empty_confirmed else (p_tile_state->>'physicalBagCount')::integer = 0 end,
      current_player_id = p_current_player_id,
      pass_streak = p_pass_streak,
      ended_reason = p_ended_reason,
      ended_by = p_ended_by,
      ended_at = p_ended_at,
      final_result = p_final_result,
      updated_at = now()
  where id = p_game_id;

  update public.game_players
  set score = score + coalesce(p_score, 0),
      rack = case when p_update_rack then p_rack_after else rack end
  where game_id = p_game_id and player_id = p_player_id;

  if p_action_type is not null then
    insert into public.turns (
      game_id, player_id, turn_number, action_type, move, words, hook, score,
      rack_before, rack_after, board_after, pass_streak_after
    ) values (
      p_game_id, p_player_id, p_turn_number, p_action_type, p_move, p_words,
      p_hook, p_score, p_rack_before, p_rack_after, p_board_after,
      p_pass_streak_after
    );
  end if;

  if p_final_result is not null then
    update public.game_players as players
    set score = case
      when players.player_id = (p_final_result->>'userPlayerId')::uuid
        then (p_final_result->>'userScore')::integer
      when players.player_id = (p_final_result->>'opponentPlayerId')::uuid
        then (p_final_result->>'opponentScore')::integer
      else players.score
    end
    where players.game_id = p_game_id;
  end if;
end;
$$;

revoke all on function public.record_annotated_game_action(uuid, uuid, uuid, text, jsonb, jsonb, uuid, integer, text, uuid, timestamptz, text, jsonb, jsonb, text, integer, jsonb, jsonb, boolean, jsonb, integer, integer, jsonb, jsonb, jsonb) from public;
grant execute on function public.record_annotated_game_action(uuid, uuid, uuid, text, jsonb, jsonb, uuid, integer, text, uuid, timestamptz, text, jsonb, jsonb, text, integer, jsonb, jsonb, boolean, jsonb, integer, integer, jsonb, jsonb, jsonb) to service_role;
notify pgrst, 'reload schema';
