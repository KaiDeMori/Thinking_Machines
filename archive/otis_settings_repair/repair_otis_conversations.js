window.repair_otis_conversations = async (apply_repair = false) => {
  const database_name = "otis_dio_personal_data";
  const store_name = "conversations";
  const selectable_model_ids = ["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-1"];
  const stored_default_model = localStorage.getItem("otis_dio_otis_model");
  const repair_model = selectable_model_ids.includes(stored_default_model) ? stored_default_model : "claude-opus-5-5";

  const is_object = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const is_string = (value) => typeof value === "string";
  const is_non_empty_string = (value) => is_string(value) && value !== "";
  const is_number = (value) => typeof value === "number" && !Number.isNaN(value);
  const is_optional = (value, is_valid) => value === undefined || is_valid(value);
  const has_valid_settings = (record) => is_object(record.settings) && is_non_empty_string(record.settings.model);

  const problems_of = (record) => {
    const problems = [];
    const expect = (is_valid, field_path) => { if (!is_valid) problems.push(field_path); };
    expect(is_non_empty_string(record.conversation_id), "conversation_id");
    expect(is_non_empty_string(record.intent_id), "intent_id");
    expect(is_non_empty_string(record.created_at), "created_at");
    expect(is_object(record.conversation_opening), "conversation_opening");
    expect(has_valid_settings(record), "settings");
    expect(is_optional(record.title, is_string), "title");
    expect(is_optional(record.summary, is_string), "summary");
    expect(is_optional(record.category_id, is_non_empty_string), "category_id");
    expect(is_optional(record.taxonomized_at, is_string), "taxonomized_at");
    if (!Array.isArray(record.turns)) return [...problems, "turns"];
    record.turns.forEach((turn, index) => {
      const path = `turns[${index}]`;
      if (!is_object(turn)) { problems.push(path); return; }
      expect(is_non_empty_string(turn.turn_id), `${path}.turn_id`);
      expect(is_non_empty_string(turn.intent_id), `${path}.intent_id`);
      expect(is_string(turn.user_prompt), `${path}.user_prompt`);
      expect(["ready_to_reveal", "complete"].includes(turn.turn_status), `${path}.turn_status`);
      expect(is_non_empty_string(turn.created_at), `${path}.created_at`);
      expect(Array.isArray(turn.messages), `${path}.messages`);
      expect(is_string(turn.message_id), `${path}.message_id`);
      expect(is_optional(turn.request_tokens, is_number), `${path}.request_tokens`);
      expect(is_optional(turn.cache_TTL, (value) => ["5m", "1h"].includes(value)), `${path}.cache_TTL`);
      expect(is_optional(turn.first_round_request_tokens, is_number), `${path}.first_round_request_tokens`);
      expect(is_optional(turn.round_count, is_number), `${path}.round_count`);
    });
    return problems;
  };

  const request_result = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const database = await new Promise((resolve, reject) => {
    const open_request = indexedDB.open(database_name);
    const abort_creation_of_absent_database = () => open_request.transaction.abort();
    open_request.onupgradeneeded = abort_creation_of_absent_database;
    open_request.onsuccess = () => resolve(open_request.result);
    open_request.onerror = () => reject(open_request.error?.name === "AbortError"
      ? new Error(`No "${database_name}" database in this tab. Run this in the Otis tab.`)
      : open_request.error);
  });

  try {
    const read_all_records = () => request_result(database.transaction(store_name, "readonly").objectStore(store_name).getAll());
    const show_report = (records) => console.table(records.map((record) => ({
      conversation_id: record.conversation_id,
      title: record.title ?? "",
      created_at: record.created_at,
      turns: Array.isArray(record.turns) ? record.turns.length : "?",
      problems: problems_of(record).join(", ") || "none",
    })));

    const records = await read_all_records();
    const records_to_repair = records.filter((record) => !has_valid_settings(record));

    const backup_link = document.createElement("a");
    backup_link.href = URL.createObjectURL(new Blob([JSON.stringify(records)], { type: "application/json" }));
    backup_link.download = `otis_conversations_backup_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    document.body.append(backup_link);
    backup_link.click();
    backup_link.remove();

    console.log(`Database version ${database.version}: ${records.length} conversations, ${records_to_repair.length} without valid settings. Repair model: ${repair_model}. Backup downloaded.`);
    show_report(records);
    if (!apply_repair) {
      console.log("Nothing was written. To repair: await repair_otis_conversations(true)");
      return;
    }

    const write_transaction = database.transaction(store_name, "readwrite");
    const store = write_transaction.objectStore(store_name);
    for (const record of records_to_repair) {
      store.put({ ...record, settings: { ...(is_object(record.settings) ? record.settings : {}), model: repair_model } });
    }
    await new Promise((resolve, reject) => {
      write_transaction.oncomplete = () => resolve();
      write_transaction.onabort = () => reject(write_transaction.error);
    });
    console.log(`Repaired ${records_to_repair.length} conversations. After the repair:`);
    show_report(await read_all_records());
  } finally {
    database.close();
  }
};
await repair_otis_conversations();
