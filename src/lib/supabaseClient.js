import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

const hasSupabaseConfig = Boolean(supabaseUrl && supabaseAnonKey);

if (!hasSupabaseConfig) {
  console.warn(
    "[UJI] Supabase belum dikonfigurasi — menggunakan penyimpanan lokal (in-memory/localStorage). Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env untuk koneksi Supabase."
  );
}

function createMockSupabaseClient() {
  const SESSION_KEY = "uji_mock_session";
  const DATA_KEY = "uji_mock_experiments";
  const DEFAULT_SESSION = {
    user: { id: "local-demo-user", email: "demo@uji.local" },
  };

  let memoryExperiments = [];
  const listeners = new Set();

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // ignore storage errors in restricted environments
    }
  }

  let currentSession = readStorage(SESSION_KEY, DEFAULT_SESSION);
  memoryExperiments = readStorage(DATA_KEY, []);

  function notify(event, session) {
    for (const cb of listeners) {
      try {
        cb(event, session);
      } catch {
        // ignore listener errors
      }
    }
  }

  function setSession(session, event) {
    currentSession = session;
    writeStorage(SESSION_KEY, session);
    notify(event, session);
  }

  function makeSelectBuilder(table) {
    const filters = [];
    let sortSpec = null;

    const promise = Promise.resolve().then(() => {
      if (table !== "experiments") {
        return { data: [], error: null };
      }
      let rows = [...memoryExperiments];
      for (const f of filters) {
        rows = rows.filter((row) => row[f.column] === f.value);
      }
      if (sortSpec) {
        const { column, ascending } = sortSpec;
        rows.sort((a, b) => {
          const av = a[column];
          const bv = b[column];
          if (av === bv) return 0;
          const cmp = av < bv ? -1 : 1;
          return ascending ? cmp : -cmp;
        });
      }
      return { data: rows, error: null };
    });

    promise.eq = (column, value) => {
      filters.push({ column, value });
      return promise;
    };
    promise.order = (column, options = {}) => {
      sortSpec = { column, ascending: options.ascending !== false };
      return promise;
    };

    return promise;
  }

  function makeDeleteBuilder(table) {
    const filters = [];

    const promise = Promise.resolve().then(() => {
      if (table === "experiments") {
        memoryExperiments = memoryExperiments.filter(
          (row) => !filters.every((f) => row[f.column] === f.value)
        );
        writeStorage(DATA_KEY, memoryExperiments);
      }
      return { error: null };
    });

    promise.eq = (column, value) => {
      filters.push({ column, value });
      return promise;
    };

    return promise;
  }

  return {
    auth: {
      async getSession() {
        return { data: { session: currentSession }, error: null };
      },
      onAuthStateChange(callback) {
        listeners.add(callback);
        return {
          data: {
            subscription: {
              unsubscribe() {
                listeners.delete(callback);
              },
            },
          },
        };
      },
      async signInWithPassword({ email }) {
        const cleanEmail = (email || "demo@uji.local").trim().toLowerCase();
        const session = {
          user: { id: cleanEmail === "demo@uji.local" ? "local-demo-user" : `local-${cleanEmail}`, email: cleanEmail },
        };
        setSession(session, "SIGNED_IN");
        return { data: { session, user: session.user }, error: null };
      },
      async signUp({ email }) {
        const cleanEmail = (email || "demo@uji.local").trim().toLowerCase();
        const session = {
          user: { id: cleanEmail === "demo@uji.local" ? "local-demo-user" : `local-${cleanEmail}`, email: cleanEmail },
        };
        setSession(session, "SIGNED_IN");
        return { data: { session, user: session.user }, error: null };
      },
      async signOut() {
        setSession(null, "SIGNED_OUT");
        return { error: null };
      },
    },
    from(table) {
      return {
        select() {
          return makeSelectBuilder(table);
        },
        async insert(payload) {
          if (table !== "experiments") {
            return { data: null, error: null };
          }
          const items = Array.isArray(payload) ? payload : [payload];
          const inserted = items.map((item) => ({
            id: typeof crypto !== "undefined" && crypto.randomUUID
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            created_at: new Date().toISOString(),
            ...item,
          }));
          memoryExperiments = [...inserted, ...memoryExperiments];
          writeStorage(DATA_KEY, memoryExperiments);
          return { data: inserted, error: null };
        },
        delete() {
          return makeDeleteBuilder(table);
        },
      };
    },
  };
}

export const supabase = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseAnonKey)
  : createMockSupabaseClient();
