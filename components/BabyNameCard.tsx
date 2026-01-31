
import React from 'react';
import { BabyName } from '../types';

interface BabyNameCardProps {
  item: BabyName;
  onVote: (nameId: string, type: number) => void;
  currentUserId: string;
  disabled?: boolean;
}

const genderColors = {
  boy: 'bg-blue-50 border-blue-200 text-blue-700',
  girl: 'bg-pink-50 border-pink-200 text-pink-700',
  unisex: 'bg-yellow-50 border-yellow-200 text-yellow-700'
};

const genderIcons = {
  boy: 'fa-mars',
  girl: 'fa-venus',
  unisex: 'fa-venus-mars'
};

const BabyNameCard: React.FC<BabyNameCardProps> = ({ item, onVote, disabled }) => {
  const score = item.upvotes - item.downvotes;

  return (
    <div className={`relative flex items-center justify-between p-4 mb-4 border rounded-2xl shadow-sm transition-all hover:shadow-md ${genderColors[item.gender]}`}>
      <div className="flex items-center space-x-4">
        <div className="flex flex-col items-center justify-center min-w-[50px] space-y-1">
          <button 
            onClick={() => onVote(item.id, 1)}
            disabled={disabled}
            className={`p-1 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${item.user_vote === 1 ? 'bg-green-500 text-white shadow-lg scale-110' : 'hover:bg-green-100 text-green-600'}`}
          >
            <i className="fa-solid fa-chevron-up text-lg"></i>
          </button>
          <span className="font-bold text-xl">{score}</span>
          <button 
            onClick={() => onVote(item.id, -1)}
            disabled={disabled}
            className={`p-1 rounded-full transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${item.user_vote === -1 ? 'bg-red-500 text-white shadow-lg scale-110' : 'hover:bg-red-100 text-red-600'}`}
          >
            <i className="fa-solid fa-chevron-down text-lg"></i>
          </button>
        </div>

        <div>
          <h3 className="text-2xl font-bold capitalize flex items-center gap-2">
            {item.name}
            <i className={`fa-solid ${genderIcons[item.gender]} text-sm opacity-60`}></i>
          </h3>
          {item.meaning && (
            <p className="text-sm italic opacity-80 line-clamp-2 max-w-xs">{item.meaning}</p>
          )}
          <p className="text-[10px] mt-1 opacity-50 font-medium">Added by {item.added_by_name}</p>
        </div>
      </div>

      <div className="hidden sm:flex flex-col items-end text-xs opacity-40">
        <div className="flex space-x-2">
          <span><i className="fa-solid fa-thumbs-up mr-1"></i>{item.upvotes}</span>
          <span><i className="fa-solid fa-thumbs-down mr-1"></i>{item.downvotes}</span>
        </div>
      </div>
    </div>
  );
};

export default BabyNameCard;
