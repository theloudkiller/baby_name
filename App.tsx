
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { supabase } from './supabaseClient';
import { BabyName, Gender, UserSession, AISuggestion } from './types';
import { getAIBabyNames, getNameMeaning, geminiEnabled } from './geminiService';
import BabyNameCard from './components/BabyNameCard';

const App: React.FC = () => {
  const [names, setNames] = useState<BabyName[]>([]);
  const [session, setSession] = useState<UserSession | null>(null);
  const [userNameInput, setUserNameInput] = useState('');
  const [userPhoneInput, setUserPhoneInput] = useState('');
  const [filter, setFilter] = useState<Gender | 'all'>('all');
  const [isAdding, setIsAdding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  
  // New Name Form State
  const [newName, setNewName] = useState('');
  const [newGender, setNewGender] = useState<Gender>('unisex');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<AISuggestion[]>([]);

  // Load session from local storage
  useEffect(() => {
    const savedSession = localStorage.getItem('tiny_names_session');
    if (savedSession) {
      setSession(JSON.parse(savedSession));
    }
    setIsLoading(false);
  }, []);

  const fetchData = useCallback(async () => {
    if (!session || !supabase) return;
    
    setIsLoading(true);
    try {
      const { data: namesData, error: namesError } = await supabase
        .from('names')
        .select('*')
        .order('created_at', { ascending: false });

      if (namesError) throw namesError;

      const { data: votesData, error: votesError } = await supabase
        .from('votes')
        .select('*');

      if (votesError) throw votesError;

      const processedNames: BabyName[] = namesData.map(name => {
        const nameVotes = votesData.filter(v => v.name_id === name.id);
        const upvotes = nameVotes.filter(v => v.vote_type === 1).length;
        const downvotes = nameVotes.filter(v => v.vote_type === -1).length;
        const userVote = nameVotes.find(v => v.user_id === session.userId)?.vote_type;

        return {
          ...name,
          upvotes,
          downvotes,
          user_vote: userVote
        };
      });

      setNames(processedNames);
    } catch (err) {
      console.error("Error fetching data:", err);
    } finally {
      setIsLoading(false);
    }
  }, [session]);

  useEffect(() => {
    if (session) {
      fetchData();
    }
  }, [session, fetchData]);

  // Check if Supabase is properly configured
  if (!supabase) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-red-50">
        <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-red-100 text-center">
          <i className="fa-solid fa-triangle-exclamation text-5xl text-red-500 mb-4"></i>
          <h1 className="text-2xl font-bold text-gray-800">Configuration Required</h1>
          <p className="text-gray-600 mt-4 leading-relaxed">
            Please add <code className="bg-gray-100 px-1 rounded text-red-600">SUPABASE_URL</code> and <code className="bg-gray-100 px-1 rounded text-red-600">SUPABASE_ANON_KEY</code> to your environment variables in Vercel.
          </p>
          <div className="mt-6 text-sm text-gray-400">
            Check the <code className="font-mono">.env.example</code> file for guidance.
          </div>
        </div>
      </div>
    );
  }

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userNameInput.trim() || !userPhoneInput.trim() || !supabase) return;
    
    setIsLoggingIn(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .upsert({ 
          phone: userPhoneInput.trim(), 
          name: userNameInput.trim() 
        }, { onConflict: 'phone' })
        .select();

      if (error) throw error;
      if (!data || data.length === 0) throw new Error("No user returned");

      const user = data[0];
      const newSession: UserSession = {
        userName: user.name,
        userId: user.id,
        phone: user.phone
      };
      
      localStorage.setItem('tiny_names_session', JSON.stringify(newSession));
      setSession(newSession);
    } catch (err) {
      const e = err as any;
      console.error("Login error:", err);
      // Show the actual error message/details to help debugging
      const details = e?.message || e?.error || JSON.stringify(e);
      alert(`Error joining: ${details}\nCheck your Supabase tables and permissions (RLS/policies).`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAddName = async (e?: React.FormEvent, customName?: string, customGender?: Gender) => {
    if (e) e.preventDefault();
    const nameToSubmit = (customName || newName).trim();
    const genderToSubmit = customGender || newGender;

    if (!nameToSubmit || !session || !supabase) return;

    try {
      const meaning = geminiEnabled ? await getNameMeaning(nameToSubmit) : '';
      const { error } = await supabase
        .from('names')
        .insert([{ 
          name: nameToSubmit, 
          gender: genderToSubmit, 
          added_by_id: session.userId,
          added_by_name: session.userName,
          meaning 
        }]);

      if (error) throw error;
      
      setNewName('');
      setIsAdding(false);
      fetchData();
    } catch (err) {
      alert("Error adding name. Check your internet or backend settings.");
    }
  };

  const [votingIds, setVotingIds] = useState<Record<string, boolean>>({});

  const handleVote = async (nameId: string, type: number) => {
    if (!session || !supabase) return;

    // prevent double clicks
    if (votingIds[nameId]) return;
    setVotingIds(prev => ({ ...prev, [nameId]: true }));

    try {
      // fetch existing vote for this user/name pair to ensure single vote exists
      const { data: existing, error: fetchError } = await supabase
        .from('votes')
        .select('*')
        .match({ name_id: nameId, user_id: session.userId })
        .limit(1);

      if (fetchError) throw fetchError;

      if (existing && existing.length > 0) {
        const ev = existing[0] as any;
        if (ev.vote_type === type) {
          // toggle off
          const { error } = await supabase
            .from('votes')
            .delete()
            .match({ id: ev.id });
          if (error) throw error;
        } else {
          // change vote type
          const { error } = await supabase
            .from('votes')
            .update({ vote_type: type })
            .match({ id: ev.id });
          if (error) throw error;
        }
      } else {
        // insert new vote
        const { error } = await supabase
          .from('votes')
          .insert([{ name_id: nameId, user_id: session.userId, vote_type: type }]);
        if (error) throw error;
      }

      fetchData();
    } catch (err) {
      console.error("Vote error:", err);
      alert('Error voting. See console for details.');
    } finally {
      setVotingIds(prev => {
        const copy = { ...prev };
        delete copy[nameId];
        return copy;
      });
    }
  };

  const handleGetAiSuggestions = async () => {
    setIsAiLoading(true);
    try {
      const styles = ['Modern', 'Vintage', 'Nature-inspired', 'Royal', 'Unique'];
      const randomStyle = styles[Math.floor(Math.random() * styles.length)];
      const suggestions = await getAIBabyNames(randomStyle, newGender);
      setAiSuggestions(suggestions);
    } catch (err) {
      console.error(err);
    } finally {
      setIsAiLoading(false);
    }
  };

  const filteredNames = useMemo(() => {
    let sorted = [...names].sort((a, b) => (b.upvotes - b.downvotes) - (a.upvotes - a.downvotes));
    if (filter === 'all') return sorted;
    return sorted.filter(n => n.gender === filter);
  }, [names, filter]);

  if (!session) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-blue-50 to-pink-50">
        <div className="bg-white p-8 rounded-3xl shadow-xl w-full max-w-md border border-gray-100 text-center">
          <div className="mb-6">
            <div className="w-20 h-20 bg-yellow-100 text-yellow-500 rounded-full flex items-center justify-center mx-auto mb-4">
              <i className="fa-solid fa-baby-carriage text-4xl"></i>
            </div>
            <h1 className="text-3xl font-bold text-gray-800">Baby Names</h1>
            <p className="text-gray-500 mt-2">Join your family's naming journey</p>
          </div>
          
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <input 
                type="text" 
                placeholder="Your Display Name"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:outline-none mb-3"
                value={userNameInput}
                onChange={(e) => setUserNameInput(e.target.value)}
                required
              />
              <input 
                type="tel" 
                placeholder="Mobile Number"
                className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:outline-none"
                value={userPhoneInput}
                onChange={(e) => setUserPhoneInput(e.target.value)}
                required
              />
            </div>
            <button 
              type="submit" 
              disabled={isLoggingIn}
              className="w-full py-3 bg-yellow-400 hover:bg-yellow-500 text-white font-bold rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-50"
            >
              {isLoggingIn ? <i className="fa-solid fa-spinner fa-spin mr-2"></i> : null}
              Start Voting
            </button>
          </form>
          <p className="mt-4 text-[10px] text-gray-400 italic">Family only. Enter your number to sync your votes across all your devices.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-24 max-w-2xl mx-auto px-4">
      <header className="py-8 text-center sticky top-0 bg-[#fdfaf6] z-10">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-2">
            <i className="fa-solid fa-baby text-2xl text-yellow-500"></i>
            <h1 className="text-2xl font-bold text-gray-800">Baby Names</h1>
          </div>
          <div className="flex items-center gap-2">
             <div className="text-xs font-semibold text-gray-400 flex items-center bg-white px-3 py-1 rounded-full shadow-sm border border-gray-100">
               <i className="fa-solid fa-user-circle mr-1"></i> {session.userName}
             </div>
             <button 
               onClick={() => { localStorage.removeItem('tiny_names_session'); setSession(null); }}
               className="text-xs text-red-400 hover:text-red-500 font-bold px-2 py-1"
             >
               Logout
             </button>
          </div>
        </div>

        <div className="flex bg-white p-1 rounded-2xl shadow-sm border border-gray-100">
          {(['all', 'boy', 'girl', 'unisex'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`flex-1 py-2 rounded-xl text-sm font-bold transition-all capitalize ${
                filter === t ? 'bg-yellow-400 text-white shadow-md' : 'text-gray-400 hover:bg-gray-50'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </header>

      <main>
        {isLoading && names.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-4">
            <div className="animate-bounce">
              <i className="fa-solid fa-spinner fa-spin text-3xl text-yellow-400"></i>
            </div>
            <p className="text-gray-400 font-medium">Loading family names...</p>
          </div>
        ) : filteredNames.length === 0 ? (
          <div className="text-center py-20">
            <i className="fa-solid fa-clipboard-list text-6xl text-gray-100 mb-4"></i>
            <p className="text-gray-400">No names found. Be the first to suggest one!</p>
            <button 
              onClick={() => setIsAdding(true)}
              className="mt-4 text-yellow-500 font-bold hover:underline"
            >
              Add a name
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredNames.map(item => (
              <BabyNameCard 
                key={item.id} 
                item={item} 
                onVote={handleVote} 
                currentUserId={session.userId}
                disabled={!!votingIds[item.id]}
              />
            ))}
          </div>
        )}
      </main>

      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 flex justify-center">
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-yellow-400 hover:bg-yellow-500 text-white h-16 w-16 rounded-full shadow-2xl flex items-center justify-center transition-all active:scale-90 hover:scale-105"
        >
          <i className="fa-solid fa-plus text-2xl"></i>
        </button>
      </div>

      {isAdding && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl animate-in slide-in-from-bottom duration-300">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-gray-800">Suggest a Name</h2>
              <button onClick={() => setIsAdding(false)} className="text-gray-400 hover:text-gray-600">
                <i className="fa-solid fa-xmark text-xl"></i>
              </button>
            </div>

            <form onSubmit={handleAddName} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Name</label>
                <input 
                  type="text" 
                  autoFocus
                  placeholder="Type a name..."
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-yellow-400 focus:outline-none text-lg"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase mb-2">Gender</label>
                <div className="flex space-x-2">
                  {(['boy', 'girl', 'unisex'] as const).map(g => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setNewGender(g)}
                      className={`flex-1 py-2 rounded-xl text-sm font-bold border transition-all capitalize ${
                        newGender === g 
                          ? 'bg-gray-800 text-white border-gray-800 shadow-lg' 
                          : 'border-gray-200 text-gray-400 hover:bg-gray-50'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <button 
                  type="submit" 
                  disabled={!newName}
                  className="w-full py-4 bg-yellow-400 hover:bg-yellow-500 text-white font-bold rounded-xl transition-all shadow-lg active:scale-95 disabled:opacity-50"
                >
                  Add Name
                </button>
              </div>
            </form>

        
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
