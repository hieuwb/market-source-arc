# Hướng Dẫn Xây Dựng Web-App Trên Arc Blockchain (Testnet)
## Tài liệu hướng dẫn chi tiết từ A-Z dành cho lập trình viên mới bắt đầu (Beginner's Guide)

Chào mừng bạn đến với hướng dẫn lập trình trên **Arc Blockchain**. Tài liệu này được thiết kế cực kỳ chi tiết, dễ hiểu, giúp các thành viên mới trong nhóm của bạn có thể tự xây dựng, kiểm thử và deploy một ứng dụng phi tập trung (dApp) hoàn chỉnh trên Arc Testnet từ con số 0.

---

## PHẦN 1: TỔNG QUAN VỀ ARC BLOCKCHAIN & "BẪY THẬP PHÂN" (DECIMALS)

### 1.1. Arc Blockchain là gì?
Arc là blockchain Layer-1 tương thích hoàn toàn với EVM (EVM-compatible) được phát triển bởi **Circle** (công ty phát hành stablecoin USDC). 

Khác với Ethereum (dùng ETH làm gas) hay Polygon (dùng POL làm gas), **Arc sử dụng USDC làm native gas token**. Điều này mang lại các lợi thế lớn:
- Phí gas ổn định, dễ dự đoán (vì được tính trực tiếp bằng USD).
- Không có rủi ro biến động giá gas token.
- Phù hợp hoàn hảo cho nền kinh tế AI Agent thực hiện các giao dịch siêu nhỏ (nanopayments) trực tiếp bằng stablecoin.

### 1.2. ⚠️ LƯU Ý CHÍ MẠNG: Khái niệm "Dual-Interface Decimals" của USDC trên Arc
Đây là phần quan trọng nhất mà bất kỳ ai mới bắt đầu code trên Arc đều **phải biết** để tránh lỗi tính toán sai số tiền lên tới **1.000.000.000.000 (10¹²) lần**.

USDC trên Arc tồn tại dưới dạng một số dư duy nhất nhưng có **2 giao diện tương tác với số chữ số thập phân (decimals) khác nhau**:

| Giao diện tương tác | Số chữ số thập phân (Decimals) | Đơn vị nhỏ nhất | Cách hoạt động / Ứng dụng |
| :--- | :---: | :--- | :--- |
| **Native Representation** | **18 decimals** | `wei` | Sử dụng thông qua lệnh gửi tiền của EVM (`msg.value`, `payable`, chuyển native coin hoặc kiểm tra số dư ví bằng `eth_getBalance`). |
| **ERC-20 Interface** | **6 decimals** | `micro-USDC` | Sử dụng khi gọi trực tiếp vào địa chỉ smart contract của USDC trên Arc (`0x3600000000000000000000000000000000000000`) qua các hàm chuẩn như `transfer`, `approve`, `balanceOf`. |

#### Quy tắc vàng khi lập trình:
> [!IMPORTANT]
> **Đồng bộ hóa Decimals xuyên suốt ứng dụng!**
> - **Nếu dự án của bạn chuyển tiền bằng cơ chế Native EVM (`msg.value`, `.call{value: ...}`)**: Bạn phải định dạng toàn bộ số tiền trên Frontend và Smart Contract với **18 decimals**. 
> - **Nếu dự án của bạn tương tác qua ERC-20**: Bạn phải dùng **6 decimals**.
> - **Tuyệt đối không trộn lẫn 2 giao diện này**. Nếu bạn nạp 1 USDC thông qua giao dịch native (yêu cầu gửi `1 * 10^18` wei) nhưng contract của bạn lại kiểm tra số dư bằng interface ERC-20 (chỉ hiểu `1 * 10^6` micro-USDC), logic hợp đồng sẽ bị lỗi nghiêm trọng.

---

## PHẦN 2: CHUẨN BỊ MÔI TRƯỜNG PHÁT TRIỂN (PRE-REQUISITES)

Để bắt đầu, thành viên cần chuẩn bị các công cụ sau trên máy tính của mình:

### 2.1. Cài đặt Node.js & npm
Node.js là môi trường chạy JavaScript ngoài trình duyệt, cần thiết để dựng Frontend.
- Tải bản LTS mới nhất tại: [https://nodejs.org/](https://nodejs.org/)
- Kiểm tra cài đặt thành công:
  ```bash
  node --version
  npm --version
  ```

### 2.2. Cài đặt Foundry (Bộ công cụ Smart Contract)
Foundry là framework viết, kiểm thử và deploy Smart Contract bằng Solidity nhanh nhất hiện nay.
- **Mac / Linux**: Mở terminal và chạy lệnh:
  ```bash
  curl -L https://foundry.paradigm.xyz | bash
  ```
  Sau đó khởi động lại terminal hoặc chạy `source ~/.bashrc` (hoặc `source ~/.zshenv`), rồi cài đặt bộ công cụ:
  ```bash
  foundryup
  ```
- **Windows**: Chạy lệnh trên môi trường Git Bash hoặc WSL (Windows Subsystem for Linux).
- Kiểm tra cài đặt thành công:
  ```bash
  forge --version
  cast --version
  ```

### 2.3. Cài đặt Ví Web3 & Cấu hình Arc Testnet
- Cài đặt extension **MetaMask** trên trình duyệt của bạn.
- Tạo một ví mới (lưu trữ 12 ký tự bảo mật cẩn thận).
- Thêm mạng **Arc Testnet** vào ví với thông số sau:
  - **Network Name**: Arc Testnet
  - **New RPC URL**: `https://rpc.testnet.arc.network`
  - **Chain ID**: `5042002`
  - **Currency Symbol**: `USDC`
  - **Block Explorer**: `https://testnet.arcscan.app`

### 2.4. Nhận USDC Testnet (Faucet)
Để deploy và test contract, bạn cần có USDC testnet làm phí gas.
- Truy cập: **[Circle Faucet](https://faucet.circle.com/)**
- Chọn mạng **Arc Testnet**.
- Dán địa chỉ ví MetaMask của bạn vào và nhấn nhận token. Bạn sẽ nhận được USDC testnet trực tiếp vào ví.

---

## PHẦN 3: XÂY DỰNG SMART CONTRACT (FOUNDRY & SOLIDITY)

### 3.1. Khởi tạo Project Foundry
Tạo một thư mục mới cho dự án của bạn (lưu ý: đặt tên không chứa dấu cách) và chạy lệnh khởi tạo:
```bash
forge init my-arc-contracts --no-git
cd my-arc-contracts
```
Cấu trúc dự án Foundry cơ bản gồm:
- `src/`: Nơi chứa code Smart Contract (`.sol`).
- `test/`: Nơi viết code kiểm thử (Unit Tests).
- `script/`: Nơi viết code script deploy.
- `foundry.toml`: File cấu hình dự án.

### 3.2. Cài đặt Thư viện OpenZeppelin
OpenZeppelin cung cấp các module bảo mật tiêu chuẩn (như chống reentrancy, phân quyền ownership).
```bash
forge install OpenZeppelin/openzeppelin-contracts
```

### 3.3. Viết Smart Contract (Ví dụ: Thanh toán tạm giữ - Escrow)
Dưới đây là một ví dụ về contract Escrow sử dụng cơ chế nạp/rút native USDC (18 decimals):

Tạo file `src/MilestoneEscrow.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// Import module chống tấn công reentrancy từ OpenZeppelin
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract MilestoneEscrow is ReentrancyGuard {
    address public client;
    address public freelancer;
    uint256 public totalAmount;
    bool public isCompleted;

    struct Milestone {
        string description;
        uint256 amount;
        bool isApproved;
        bool isReleased;
    }

    Milestone[] public milestones;

    event MilestoneApproved(uint256 id);
    event MilestoneReleased(uint256 id, uint256 amount);
    event Refunded(address client, uint256 amount);

    constructor(
        address _client,
        address _freelancer,
        string[] memory _descriptions,
        uint256[] memory _amounts
    ) payable {
        require(_descriptions.length == _amounts.length, "Mang khong khop do dai");
        require(_descriptions.length > 0, "Phai co it nhat 1 milestone");
        require(msg.value > 0, "Phai deposit USDC");

        client = _client;
        freelancer = _freelancer;
        totalAmount = msg.value;
        isCompleted = false;

        uint256 sum = 0;
        for (uint256 i = 0; i < _descriptions.length; i++) {
            milestones.push(Milestone({
                description: _descriptions[i],
                amount: _amounts[i],
                isApproved: false,
                isReleased: false
            }));
            sum += _amounts[i];
        }
        require(sum == msg.value, "Tong so tien milestones khong khop voi deposit");
    }

    function approveMilestone(uint256 id) external {
        require(msg.sender == client, "Chi client moi co quyen approve");
        require(id < milestones.length, "ID milestone khong hop le");
        require(!milestones[id].isApproved, "Da approve tu truoc");

        milestones[id].isApproved = true;
        emit MilestoneApproved(id);
    }

    // Gắn modifier nonReentrant để ngăn chặn tấn công reentrancy
    function releaseMilestone(uint256 id) external nonReentrant {
        require(msg.sender == client || msg.sender == freelancer, "Khong co quyen");
        require(id < milestones.length, "ID milestone khong hop le");
        require(milestones[id].isApproved, "Chua duoc approve");
        require(!milestones[id].isReleased, "Da giai ngan");

        uint256 amount = milestones[id].amount;
        
        // Luôn cập nhật trạng thái TRƯỚC KHI chuyển tiền (Checks-Effects-Interactions)
        milestones[id].isReleased = true;

        // Cơ chế chuyển native USDC an toàn bằng .call
        (bool ok, ) = payable(freelancer).call{value: amount}("");
        require(ok, "Chuyen tien that bai");

        emit MilestoneReleased(id, amount);

        // Kiem tra hop dong hoan thanh
        bool allReleased = true;
        for (uint256 i = 0; i < milestones.length; i++) {
            if (!milestones[i].isReleased) {
                allReleased = false;
                break;
            }
        }
        if (allReleased) {
            isCompleted = true;
        }
    }

    function getMilestones() external view returns (Milestone[] memory) {
        return milestones;
    }
}
```

> [!TIP]
> **Tại sao nên dùng `.call{value: amount}("")` thay vì `.transfer(amount)`?**
> Hàm `.transfer()` mặc định giới hạn lượng gas được chuyển đi là 2300 gas. Nếu địa chỉ nhận tiền là một Smart Contract ví (ví dụ ví multisig hoặc ví Circle AA), giao dịch rút tiền sẽ bị lỗi vì out-of-gas. Việc dùng `.call` giúp forward toàn bộ lượng gas khả dụng, đảm bảo hoạt động mượt mà cho mọi loại ví.

### 3.4. Kiểm Thử (Unit Testing)
Mọi smart contract trước khi deploy đều cần được kiểm thử kỹ lưỡng. Foundry hỗ trợ viết test trực tiếp bằng Solidity.

Tạo file `test/MilestoneEscrow.t.sol`:
```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Test.sol";
import "../src/MilestoneEscrow.sol";

contract MilestoneEscrowTest is Test {
    MilestoneEscrow public escrow;
    address public client = address(0x1);
    address public freelancer = address(0x2);

    string[] public descriptions;
    uint256[] public amounts;

    function setUp() public {
        descriptions = new string[](2);
        descriptions[0] = "Giai doan 1";
        descriptions[1] = "Giai doan 2";

        amounts = new uint256[](2);
        amounts[0] = 1 ether; // 1 USDC (18 decimals)
        amounts[1] = 2 ether; // 2 USDC (18 decimals)

        // Cấp tiền testnet giả định cho tài khoản test
        vm.deal(client, 10 ether);
    }

    function test_Deployment() public {
        vm.prank(client);
        escrow = new MilestoneEscrow{value: 3 ether}(
            client,
            freelancer,
            descriptions,
            amounts
        );

        assertEq(escrow.client(), client);
        assertEq(escrow.freelancer(), freelancer);
        assertEq(escrow.totalAmount(), 3 ether);
    }

    function test_ApproveAndRelease() public {
        vm.prank(client);
        escrow = new MilestoneEscrow{value: 3 ether}(
            client,
            freelancer,
            descriptions,
            amounts
        );

        // Client duyệt milestone 0
        vm.prank(client);
        escrow.approveMilestone(0);

        // Freelancer thực hiện rút tiền milestone 0
        uint256 initialBalance = freelancer.balance;
        vm.prank(freelancer);
        escrow.releaseMilestone(0);

        assertEq(freelancer.balance - initialBalance, 1 ether);
    }
}
```
Chạy lệnh test:
```bash
forge test
```

### 3.5. Deploy Contract Lên Arc Testnet
1. Tạo file `.env` ở thư mục gốc của dự án:
   ```env
   ARC_TESTNET_RPC_URL="https://rpc.testnet.arc.network"
   PRIVATE_KEY="0x_PRIVATE_KEY_VI_CUA_BAN"
   ```
   *(Nhớ thêm `.env` vào file `.gitignore` để tránh bị lộ khóa bảo mật)*
2. Load biến môi trường:
   ```bash
   set -a && source .env && set +a
   ```
3. Tạo script deploy trong file `script/Deploy.s.sol`:
   ```solidity
   // SPDX-License-Identifier: MIT
   pragma solidity ^0.8.20;
   
   import "forge-std/Script.sol";
   import "../src/MilestoneEscrow.sol";
   
   contract DeployScript is Script {
       function run() external {
           uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
           vm.startBroadcast(deployerPrivateKey);
           
           // Ví dụ tạo trực tiếp 1 bản copy của contract
           // Trong thực tế, bạn có thể triển khai Factory để sinh contract tự động
           vm.stopBroadcast();
       }
   }
   ```
4. Thực thi deploy:
   ```bash
   forge script script/Deploy.s.sol:DeployScript --rpc-url "$ARC_TESTNET_RPC_URL" --private-key "$PRIVATE_KEY" --broadcast
   ```
   Sau khi hoàn tất, lưu lại địa chỉ Contract đã hiển thị trên Terminal.

---

## PHẦN 4: TÍCH HỢP FRONTEND (NEXT.JS + WAGMI + RAINBOWKIT)

Dưới đây là cách xây dựng giao diện ứng dụng để người dùng cuối có thể kết nối ví MetaMask và tương tác với contract đã deploy.

### 4.1. Khởi tạo Dự Án Frontend
Chạy lệnh scaffold dự án Next.js mới ngoài thư mục contracts:
```bash
npx create-next-app@latest my-arc-frontend --ts --eslint --tailwind --app --src-dir --import-alias "@/*"
cd my-arc-frontend
```

### 4.2. Cài đặt các thư viện Web3
```bash
npm install wagmi viem @rainbow-me/rainbowkit @tanstack/react-query
```

### 4.3. Cấu hình mạng tùy chỉnh Arc Testnet
Tạo file cấu hình ví `src/lib/wagmi-config.ts` để kết nối dApp với Arc Testnet. 

Do ví dụ này chạy trên Arc Testnet nơi USDC có **18 decimals**, chúng ta sẽ cấu hình `nativeCurrency` tương ứng:
```typescript
import { createConfig, http } from 'wagmi';
import { defineChain } from 'viem';
import { injected } from 'wagmi/connectors';

// Định nghĩa chain Arc Testnet tùy chỉnh
export const arcTestnet = defineChain({
  id: 5042002,
  name: 'Arc Testnet',
  nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc.testnet.arc.network'] },
  },
  blockExplorers: {
    default: { name: 'ArcScan', url: 'https://testnet.arcscan.app' },
  },
  testnet: true,
});

// Khởi tạo Wagmi Config chỉ với ví Injected (MetaMask)
// Giúp tránh việc bắt buộc phải đăng ký WalletConnect Project ID khi chạy local
export const config = createConfig({
  chains: [arcTestnet],
  connectors: [injected()],
  transports: {
    [arcTestnet.id]: http('https://rpc.testnet.arc.network'),
  },
});
```

### 4.4. Tạo Component Bọc Provider
Tạo file `src/app/providers.tsx` để cung cấp môi trường Web3 cho toàn bộ app:
```typescript
'use client';

import React from 'react';
import '@rainbow-me/rainbowkit/styles.css';
import { RainbowKitProvider, darkTheme } from '@rainbow-me/rainbowkit';
import { WagmiProvider } from 'wagmi';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { config } from '../lib/wagmi-config';

const queryClient = new QueryClient();

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={darkTheme()}>
          {children}
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
```

Bọc root layout tại `src/app/layout.tsx`:
```typescript
import { Providers } from "./providers";
import "./globals.css";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### 4.5. Đọc & Ghi Dữ Liệu từ Smart Contract
Wagmi cung cấp các hooks để gọi các hàm trong Smart Contract:
- `useReadContract`: Dùng để đọc dữ liệu (ví dụ xem danh sách milestone, số dư).
- `useWriteContract`: Dùng để gửi giao dịch làm thay đổi trạng thái blockchain (như nạp tiền, duyệt, giải ngân).

#### Ví dụ đọc dữ liệu:
```typescript
import { useReadContract } from 'wagmi';
import { parseUnits } from 'viem';

// ABI là cấu trúc JSON của Contract được copy từ thư mục `out/` sau khi build xong
const MY_CONTRACT_ABI = [...] as const;
const CONTRACT_ADDRESS = "0x...";

const { data: milestones, isPending } = useReadContract({
  address: CONTRACT_ADDRESS,
  abi: MY_CONTRACT_ABI,
  functionName: 'getMilestones',
});
```

#### Ví dụ ghi dữ liệu (Gửi giao dịch nạp tiền):
```typescript
import { useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { parseUnits } from 'viem';

const { writeContract, data: txHash } = useWriteContract();

// Chờ giao dịch hoàn tất trên blockchain
const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({
  hash: txHash,
});

const handleApproveMilestone = (milestoneId: number) => {
  writeContract({
    address: CONTRACT_ADDRESS,
    abi: MY_CONTRACT_ABI,
    functionName: 'approveMilestone',
    args: [BigInt(milestoneId)],
  });
};
```

---

## PHẦN 5: DEPLOY LÊN VERCEL & ĐƯA LÊN GITHUB

Khi code frontend đã chạy ổn định ở local, bạn có thể triển khai dự án lên Internet.

### 5.1. Thiết lập Git & Đẩy lên GitHub
1. Khởi tạo Git ở thư mục gốc của monorepo:
   ```bash
   git init
   ```
2. Tạo file `.gitignore` để loại bỏ các thư mục build và file bí mật:
   ```text
   node_modules/
   .next/
   out/
   cache/
   broadcast/
   .env
   .env.local
   ```
3. Commit và push code lên GitHub:
   ```bash
   git add .
   git commit -m "feat: setup project"
   git remote add origin <LINK_REPO_GITHUB>
   git branch -M main
   git push -u origin main
   ```

### 5.2. Deploy lên Vercel
1. Truy cập Vercel Dashboard và liên kết với tài khoản GitHub của bạn.
2. Nhập Repository bạn vừa push lên.
3. Cấu hình cài đặt:
   - **Root Directory**: Chọn thư mục frontend (ví dụ `my-arc-frontend` hoặc `frontend`).
   - **Environment Variables**: Thêm các biến môi trường của dự án (ví dụ `NEXT_PUBLIC_FACTORY_ADDRESS`, v.v.).
4. Nhấn **Deploy** và chờ Vercel biên dịch ứng dụng. Sau khi hoàn tất, ứng dụng sẽ có một đường dẫn trực tuyến (URL) hoạt động 24/7!

---

## TỔNG KẾT
Lập trình trên Arc Blockchain rất tương đồng với các EVM L2 thông thường, điểm khác biệt cốt lõi nằm ở việc **USDC đóng vai trò là gas và có cấu trúc dual-decimals (18 decimals ở tầng native và 6 decimals ở tầng ERC-20)**. Bằng việc nắm vững quy tắc đồng bộ decimals và cấu hình ví chuẩn xác, nhóm của bạn sẽ dễ dàng làm quen và xây dựng các dApp ưu việt trên hệ sinh thái này!