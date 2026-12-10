export const coins=[
 {code:'BTC',name:'Bitcoin',icon:'/assets/b72ffefe1f693d0f.svg',networks:['Bitcoin','BNB Smart Chain (BEP-20)']},
 {code:'USDT',name:'Tether',icon:'/assets/23419b69917dbd83.svg',networks:['Ethereum (ERC-20)','Tron (TRC-20)','BNB Smart Chain (BEP-20)','Polygon']},
 {code:'ETH',name:'Ethereum',icon:'/assets/391618de9276b35a.svg',networks:['Ethereum (ERC-20)','Arbitrum One','Optimism','Base']},
 {code:'BNB',name:'BNB',icon:'/assets/de15ca13c184fe16.svg',networks:['BNB Smart Chain (BEP-20)']},
 {code:'SOL',name:'Solana',icon:'/assets/8ebd5d29c50d9def.svg',networks:['Solana']},
 {code:'TRX',name:'Tron',icon:'/assets/original/76f7bdd178040c0e9d44.svg',networks:['Tron (TRC-20)']},
 {code:'LTC',name:'Litecoin',icon:'/assets/c1c1f2d34f809d15.svg',networks:['Litecoin']},
 {code:'USDC',name:'USD Coin',icon:'/assets/original/b20778242a182d8c8294.svg',networks:['Ethereum (ERC-20)','Polygon','Solana','Base']}
];

// Публичные адреса приёма (только для получения, без приватных ключей и сид-фраз).
export const depositAddresses={
 evm:'0x27610a4B56362E626aC7C9B803a1a7425AE1E8D3',
 tron:'TQN2CwGZotHXzZUGgrWZpD4fnSvPhJ77uJ',
 solana:'EwoiZk1dLseA8MYW8PntCDhqicwmv3mjRbZ5gjJhWAAT',
 btc:'bc1qupjqk3akg649rz4p3yr5lmwtg6sch6wzng22zv'
};

// Пары монета/сеть, для которых работает автоматическое зачисление депозита.
export const depositPairs=[
 {currency:'BTC',network:'Bitcoin'},
 {currency:'USDT',network:'Tron (TRC-20)'},
 {currency:'USDT',network:'BNB Smart Chain (BEP-20)'},
 {currency:'USDT',network:'Ethereum (ERC-20)'},
 {currency:'USDC',network:'Ethereum (ERC-20)'},
 {currency:'USDC',network:'Solana'},
 {currency:'ETH',network:'Ethereum (ERC-20)'},
 {currency:'BNB',network:'BNB Smart Chain (BEP-20)'},
 {currency:'SOL',network:'Solana'},
 {currency:'TRX',network:'Tron (TRC-20)'}
];

